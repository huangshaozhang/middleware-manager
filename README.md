<div align="center">

# 中间件管理器

**本地中间件可视化管理工具**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-33+-blue.svg)](https://www.electronjs.org/)
[![Vue](https://img.shields.io/badge/Vue-3-brightgreen.svg)](https://vuejs.org/)

[English](./README_EN.md) | 中文

</div>

一个基于 Electron + Vue 3 的桌面应用，用于可视化管理本地中间件（Nacos、Nginx、Kafka、ZooKeeper、ElasticSearch、Kibana、Logstash 等）的启动、停止、状态监控和日志查看。

## ✨ 功能特性

- 🚀 **服务启停控制** — 一键启动/停止/重启，支持批量操作
- 📊 **运行状态监控** — 实时检测服务运行状态，异常退出自动通知
- 📋 **日志实时查看** — 支持 UTF-8/GBK 编码自动识别，日志级别着色，关键词搜索高亮，自动滚动
- 📁 **服务分组管理** — 按分组组织服务，分组批量启停
- 🔗 **依赖启动** — 配置服务依赖关系，自动按拓扑顺序启动依赖链（如 Kafka 依赖 ZooKeeper）
- 📤 **配置导入导出** — JSON 格式导入导出服务配置，方便团队共享
- 🔄 **进程恢复** — 应用重启后自动检测仍在运行的服务进程，无需手动重启
- 🛡️ **停止保护** — 停止被依赖的服务时，自动提示并支持级联停止

## 🖥️ 截图

> *待补充*

## 🛠️ 技术栈

| 技术 | 版本 | 说明 |
|------|------|------|
| [Electron](https://www.electronjs.org/) | 33+ | 桌面应用框架 |
| [Vue 3](https://vuejs.org/) | 3.5+ | 前端框架（Composition API） |
| [TypeScript](https://www.typescriptlang.org/) | 6+ | 类型安全 |
| [Pinia](https://pinia.vuejs.org/) | 3+ | 状态管理 |
| [Element Plus](https://element-plus.org/) | 2.14+ | UI 组件库 |
| [Vite](https://vitejs.dev/) | 8+ | 构建工具 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- npm 9+

### 安装与运行

```bash
# 克隆仓库
git clone https://github.com/<your-username>/middleware-manager.git
cd middleware-manager

# 安装依赖
npm install

# 开发模式运行
npm run dev
```

### 构建打包

```bash
# 构建
npm run build

# 打包为 Windows 安装程序
npm run electron:build
```

打包产物位于 `release/` 目录。

## 📖 使用说明

1. 点击「新增服务」添加中间件配置
2. 填写**工作目录**（必填）— 服务所在目录
3. 填写**启动命令**（必填）— 如 `startup.cmd` 或 `bin\kafka-server-start.bat config\server.properties`
4. 可选填**停止命令** — 如 `shutdown.cmd`，不填则使用强制终止进程
5. 配置**依赖关系**后，启动服务会自动先启动依赖服务
6. 点击服务卡片上的启动/停止按钮控制服务

### 配置示例

| 服务 | 工作目录 | 启动命令 | 停止命令 |
|------|---------|---------|---------|
| Nacos | `E:\dev\nacos` | `bin\startup.cmd -m standalone` | `bin\shutdown.cmd` |
| Kafka | `E:\kafka` | `bin\windows\kafka-server-start.bat config\server.properties` | |
| Nginx | `E:\dev\nginx` | `nginx.exe` | `nginx.exe -s quit` |

## 🤝 参与贡献

欢迎贡献代码！请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'feat: 添加某个功能'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 提交 Pull Request

## 📄 许可证

本项目基于 [MIT](LICENSE) 许可证开源。
