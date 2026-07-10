<div align="center">

# Middleware Manager

**A Visual Management Tool for Local Middleware Services**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-33+-blue.svg)](https://www.electronjs.org/)
[![Vue](https://img.shields.io/badge/Vue-3-brightgreen.svg)](https://vuejs.org/)

中文 | [English](./README_EN.md)

</div>

A desktop application built with Electron + Vue 3 for visually managing local middleware services (Nacos, Nginx, Kafka, ZooKeeper, ElasticSearch, Kibana, Logstash, etc.) — start, stop, monitor status, and view logs.

## ✨ Features

- 🚀 **Service Lifecycle Control** — One-click start/stop/restart with batch operations
- 📊 **Runtime Status Monitoring** — Real-time status detection with crash notifications
- 📋 **Live Log Viewer** — UTF-8/GBK auto-detection, log level coloring, keyword search & highlight, auto-scroll
- 📁 **Service Grouping** — Organize services by group, batch start/stop per group
- 🔗 **Dependency-based Startup** — Configure service dependencies, auto-start in topological order (e.g., Kafka depends on ZooKeeper)
- 📤 **Config Import/Export** — Import/export service configurations in JSON format for team sharing
- 🔄 **Process Recovery** — Auto-detect running services after app restart, no manual restart needed
- 🛡️ **Stop Protection** — Warn about dependent services when stopping, with cascade stop support

## 🖥️ Screenshots

> *Coming soon*

## 🛠️ Tech Stack

| Technology | Version | Description |
|------------|---------|-------------|
| [Electron](https://www.electronjs.org/) | 33+ | Desktop app framework |
| [Vue 3](https://vuejs.org/) | 3.5+ | Frontend framework (Composition API) |
| [TypeScript](https://www.typescriptlang.org/) | 6+ | Type safety |
| [Pinia](https://pinia.vuejs.org/) | 3+ | State management |
| [Element Plus](https://element-plus.org/) | 2.14+ | UI component library |
| [Vite](https://vitejs.dev/) | 8+ | Build tool |

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### Install & Run

```bash
# Clone the repository
git clone https://github.com/<your-username>/middleware-manager.git
cd middleware-manager

# Install dependencies
npm install

# Run in development mode
npm run dev
```

### Build & Package

```bash
# Build
npm run build

# Package as Windows installer
npm run electron:build
```

The packaged installer will be in the `release/` directory.

## 📖 Usage

1. Click "Add Service" to configure a middleware service
2. Fill in the **Working Directory** (required) — the service's home directory
3. Fill in the **Start Command** (required) — e.g., `startup.cmd` or `bin\kafka-server-start.bat config\server.properties`
4. Optionally fill in the **Stop Command** — e.g., `shutdown.cmd`; if empty, the process will be force-killed
5. Configure **Dependencies** — starting a service will automatically start its dependencies first
6. Click the start/stop button on the service card to control the service

### Configuration Examples

| Service | Working Directory | Start Command | Stop Command |
|---------|------------------|---------------|--------------|
| Nacos | `E:\dev\nacos` | `bin\startup.cmd -m standalone` | `bin\shutdown.cmd` |
| Kafka | `E:\kafka` | `bin\windows\kafka-server-start.bat config\server.properties` | |
| Nginx | `E:\dev\nginx` | `nginx.exe` | `nginx.exe -s quit` |

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add some feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the [MIT License](LICENSE).