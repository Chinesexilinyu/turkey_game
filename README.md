# 🦃 感恩节火鸡大作战（本项目完全使用vibe coding）

一款类神庙逃亡的在线网页跑酷小游戏，火鸡在餐厅场景中逃亡，躲避各类障碍物和厨师的追逐。

## ✨ 功能特性
- 🎮 流畅的Canvas 2D游戏渲染，60fps刷新率
- 👤 完整的用户账号系统：注册、登录、退出
- 🏆 个人最高分记录和全服积分排行榜
- 🔐 JWT身份认证，密码加密存储
- 🌐 WebSocket实时通信，动态生成障碍物
- 📱 响应式设计，兼容主流浏览器
- 💾 SQLite数据库持久化存储数据

## 🛠️ 技术栈
### 后端
- **框架**: FastAPI + Uvicorn
- **数据库**: SQLite + SQLAlchemy ORM
- **认证**: JWT + SHA256密码加密
- **实时通信**: WebSocket

### 前端
- **渲染**: HTML5 Canvas
- **交互**: 原生JavaScript
- **样式**: Tailwind CSS

## 🚀 快速部署运行

### 环境要求
- Python 3.8+
- pip包管理器

### 1. 安装依赖
```bash
pip install fastapi uvicorn sqlalchemy python-jose[cryptography] websockets
```

### 2. 启动服务
```bash
python main.py
```

### 3. 访问游戏
服务启动后，在浏览器访问：
```
http://localhost:8000
```

> 默认服务运行在8000端口，如需修改端口可编辑main.py最后一行的端口配置。

## 🎮 游戏操作说明
- **开始游戏**: 点击"开始游戏"按钮
- **移动控制**: 使用键盘`←` `→` 方向键控制火鸡在4条跑道间移动
- **游戏目标**: 尽可能长时间躲避障碍物，获得更高分数
- **障碍物类型**:
  - 🔵 服务生
  - 🟢 客人
  - 🟠 酱汁
  - ⚪ 锅
  - 🔴 火炉

## 📡 API接口文档
服务启动后可访问Swagger接口文档：
```
http://localhost:8000/docs
```

### 核心接口
| 接口 | 方法 | 说明 | 认证 |
|------|------|------|------|
| `/api/auth/register` | POST | 用户注册 | 否 |
| `/api/auth/login` | POST | 用户登录 | 否 |
| `/api/game/score` | POST | 提交游戏分数 | 是 |
| `/api/game/rank` | GET | 获取排行榜 | 否 |
| `/ws/game` | WebSocket | 游戏实时通信 | 否 |

## 📂 项目结构
```

├── main.py              # 后端服务主文件
├── game.db              # SQLite数据库文件（自动生成）
├── static/              # 前端静态资源
│   ├── index.html       # 游戏主页面
│   └── game.js          # 游戏逻辑JS
└── README.md            # 项目说明文档
```

## 🔧 配置说明
如需修改配置，可编辑main.py中的配置项：
- `SECRET_KEY`: JWT加密密钥
- `ACCESS_TOKEN_EXPIRE_MINUTES`: 登录有效期
- `PASSWORD_SALT`: 密码加密盐值
- `SQLALCHEMY_DATABASE_URL`: 数据库连接地址

## 🐛 常见问题
1. **端口被占用**: 修改main.py最后一行的端口号，例如改为`uvicorn.run(app, host="0.0.0.0", port=8080)`
2. **依赖安装失败**: 使用`pip install --user 包名`进行用户目录安装
3. **游戏无法连接**: 检查浏览器控制台是否有跨域错误，确保前后端地址一致


