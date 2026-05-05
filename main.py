from fastapi import FastAPI, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy import create_engine, Column, Integer, String, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from jose import JWTError, jwt
import hashlib
from pydantic import BaseModel, Field, field_validator
from datetime import datetime, timedelta
import random
from typing import List, Optional

# 配置
SECRET_KEY = "thanksgiving_turkey_game_secret_key_2026"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
PASSWORD_SALT = "turkey_salt_2026"

# 数据库配置
SQLALCHEMY_DATABASE_URL = "sqlite:///./game.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# 密码加密
def hash_password(password: str) -> str:
    return hashlib.sha256((password + PASSWORD_SALT).encode()).hexdigest()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return hash_password(plain_password) == hashed_password

app = FastAPI(title="感恩节火鸡大作战")

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 静态文件服务
app.mount("/static", StaticFiles(directory="static"), name="static")

# 数据库模型
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    highest_score = Column(Integer, default=0)

class GameScore(Base):
    __tablename__ = "game_scores"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, index=True)
    username = Column(String)
    score = Column(Integer)
    created_at = Column(Float, default=datetime.now().timestamp)

Base.metadata.create_all(bind=engine)

# Pydantic模型
class UserCreate(BaseModel):
    username: str = Field(..., min_length=2, max_length=20, description="用户名长度2-20位")
    password: str = Field(..., min_length=3, max_length=20, description="密码长度3-20位")

    @field_validator('username')
    def username_not_empty(cls, v):
        if not v.strip():
            raise ValueError("用户名不能为空")
        return v.strip()

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    username: str
    highest_score: int

class ScoreSubmit(BaseModel):
    score: int

# 工具函数
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()



def get_user(db: Session, username: str):
    return db.query(User).filter(User.username == username).first()

def create_user(db: Session, username: str, password: str):
    hashed_password = hash_password(password)
    db_user = User(username=username, hashed_password=hashed_password)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str, db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    user = get_user(db, username=username)
    if user is None:
        raise credentials_exception
    return user

# WebSocket连接管理
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        await websocket.send_json(message)

manager = ConnectionManager()

# 路由
@app.get("/")
async def root():
    return FileResponse("static/index.html")

# 用户注册
@app.post("/api/auth/register", response_model=Token)
def register(user: UserCreate, db: Session = Depends(get_db)):
    db_user = get_user(db, username=user.username)
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="用户名已存在"
        )
    db_user = create_user(db, username=user.username, password=user.password)
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": db_user.username,
        "highest_score": db_user.highest_score
    }

# 用户登录
@app.post("/api/auth/login", response_model=Token)
def login(user: UserLogin, db: Session = Depends(get_db)):
    db_user = get_user(db, username=user.username.strip())
    if not db_user or not verify_password(user.password, db_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户名或密码错误"
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username.strip()}, expires_delta=access_token_expires
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": db_user.username,
        "highest_score": db_user.highest_score
    }

# 提交分数
@app.post("/api/game/score")
def submit_score(score_data: ScoreSubmit, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 保存分数记录
    db_score = GameScore(
        user_id=current_user.id,
        username=current_user.username,
        score=score_data.score
    )
    db.add(db_score)
    
    # 更新用户最高分
    if score_data.score > current_user.highest_score:
        current_user.highest_score = score_data.score
        db.commit()
        db.refresh(current_user)
    
    db.commit()
    return {"status": "success", "new_highest": score_data.score > current_user.highest_score, "highest_score": current_user.highest_score}

# 获取排行榜
@app.get("/api/game/rank")
def get_rank(db: Session = Depends(get_db), limit: int = 10):
    scores = db.query(GameScore).order_by(GameScore.score.desc()).limit(limit).all()
    return [{"username": s.username, "score": s.score, "created_at": s.created_at} for s in scores]

# 游戏WebSocket
@app.websocket("/ws/game")
async def game_websocket(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            # 简单的游戏逻辑处理，比如生成障碍物
            if data.get("type") == "get_obstacles":
                obstacles = []
                for _ in range(random.randint(2, 5)):
                    obstacle_type = random.choice(["waiter", "guest", "sauce", "pot", "fire"])
                    x_pos = random.randint(0, 3)  # 4条跑道
                    obstacles.append({"type": obstacle_type, "x": x_pos, "y": 10 + random.random() * 5})
                await manager.send_personal_message({"type": "obstacles", "data": obstacles}, websocket)
    except WebSocketDisconnect:
        manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
