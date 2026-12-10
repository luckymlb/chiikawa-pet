<div align="center">

<img src="./src/assets/sprites/classic/happy.png" width="128" alt="Chiikawa Pet" />

# 🐾 吉伊桌面宠物 · Chiikawa Pet

**超轻量、手绘治愈风吉伊（ちいかわ）桌面宠物 — 支持 macOS & Windows 透明悬浮**

[![Release](https://img.shields.io/github/v/release/luckymlb/chiikawa-pet?style=flat-square&color=ff8fa8&label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC)](https://github.com/luckymlb/chiikawa-pet/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-6c8cff?style=flat-square)](#%EF%B8%8F-%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD%E5%AE%89%E8%A3%85)
[![Tauri 2](https://img.shields.io/badge/Built%20with-Tauri%202-24C8DB?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app/)
[![Size](https://img.shields.io/badge/%E5%AE%89%E8%A3%85%E5%8C%85-~2--4MB-88c999?style=flat-square)](#%EF%B8%8F-%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD%E5%AE%89%E8%A3%85)
[![Lightweight](https://img.shields.io/badge/%E8%B5%84%E6%BA%90%E5%8D%A0%E7%94%A8-%E6%9E%81%E4%BD%8E%E5%86%85%E5%AD%98%20%7C%20%E9%9D%99%E7%BD%AECPU%3C1%25-ffb3c6?style=flat-square)](#-极低资源与内存占用)

[⬇️ 前往 Releases 直接下载](https://github.com/luckymlb/chiikawa-pet/releases/latest) · [✨ 核心玩法](#-核心玩法与特色) · [⚡ 资源与内存占用](#-极低资源与内存占用) · [🛠 本地开发与打包](#-本地开发与打包)

</div>

---

## 🎬 实机效果演示

<div align="center">
<table>
  <tr>
    <td align="center">
      <img src="./docs/assets/demo-interactions.gif" width="320" alt="吉伊互动演示：摸头、戳肚子、讨伐棒、投喂零食" /><br/>
      <b>摸头开心 · 连戳哭哭 · 粉色讨伐棒 · 投喂零食</b>
    </td>
    <td align="center">
      <img src="./docs/assets/demo-features.gif" width="320" alt="吉伊功能演示：拔草解压、每日抽签、陪伴小本本、番茄专注钟" /><br/>
      <b>拔草解压 · 欧皇抽签 · 陪伴小本本 · 专注钟与提醒</b>
    </td>
  </tr>
</table>
</div>

---

## ⬇️ 直接下载安装

前往 [**Releases 最新版本**](https://github.com/luckymlb/chiikawa-pet/releases/latest) 直接下载对应平台的安装包，解压/安装即可把吉伊领回桌面：

| 平台 | 推荐安装包 | 说明 |
| --- | --- | --- |
| **macOS (Apple Silicon / M 芯片)** | `Chiikawa-Pet-v1.0.0-macOS-aarch64.dmg` | 双击挂载后拖入「应用程序」即可（约 2.2 MB） |
| **Windows (64位 · 安装版)** | `Chiikawa-Pet-v1.0.0-Windows-x64-Setup.exe` | 中文安装向导，支持快捷方式与卸载（约 3.7 MB） |
| **Windows (64位 · 绿色便携版)** | `Chiikawa-Pet-v1.0.0-Windows-x64-Portable.exe` | 无需安装，双击即运行（约 4.0 MB） |

> 💡 **macOS 首次打开提示「已损坏 / 无法验证开发者」？**  
> 因为开源个人应用未购买苹果开发者签名，在终端执行一次以下命令即可正常打开：
> ```bash
> xattr -cr "/Applications/Chiikawa Pet.app"
> ```

---

## ✨ 核心玩法与特色

### 1. 原汁原味 · 极速轻量
- **手绘纯白吉伊**：Nagano 风格柔和墨线、软 Q 糯米糍弹性挤压动效、自然眨眼与呼吸节奏。
- **Tauri 2 原生驱动**：无 3D/Live2D 渲染和 Electron 负担，安装包仅 **2~4 MB**，主进程内存仅约 **30 MB**，静置时 CPU 近乎零占用，支持 **一键省电休眠**（详见 [极低资源与内存占用](#-极低资源与内存占用)）。
- **安静陪伴不打扰**：默认静音、无弹窗骚扰；长时间不互动会自动进入慢节奏安静陪伴（看书、打盹、偶尔饭点偷吃小零食或轻轻散个步），工作学习零干扰。

### 2. 灵魂桌面互动
- **轻抚 / 轻点头顶** → 眯眼冒爱心与音符 `嘿嘿♪`
- **连戳肚子 3 下** → 委屈大眼蓄满泪珠 `哇…哇哇…别戳了…`（再摸摸头就会破涕为笑）
- **按住拎起拖动** → 悬空慌张乱蹬小短腿，随意放到屏幕任意角落
- **鼠标快速晃动 / 点击讨伐棒** → 勇敢但腿抖地掏出**粉色讨伐棒（刺叉）** `呀——!!`
- **投喂 4 种零食** → 🍰 草莓奶油蛋糕 / 🍪 姜饼人 / 🥛 热牛奶 / 🍜 郎拉面

### 3. 打工人 & 学生党治愈小工具（悬停底部 5 键胶囊 Dock）
- **🌿 拔草解压小游戏**：随时和吉伊一起在桌面拔 5 簇小草，赚到报酬一起撒花庆祝。
- **🎁 每日欧皇抽签**：每天一支专属吉伊运势签，把吉伊的逆天抽奖运分你一半。
- **📖 一起打工专注钟**：15 / 25 / 45 分钟番茄钟，支持随时暂停/继续，吉伊会掏出小本子陪你认真学习工作。
- **💧 喝水护眼 & 🌇 下班倒计时**：可按需开启每 45 分钟喝水提醒、自定义下班时间倒计时（默认静默，绝不强行打扰）。
- **📓 陪伴小本本**：记录陪伴天数、摸头次数、投喂零食、打工/拔草次数，解锁「摸头狂魔」「甜品鉴赏家」「除草5级搭档」「吉伊最佳挚友」等可爱称号。
- **🧭 5 步微引导**：首次打开有轻巧的新手引导，30 秒上手全部互动。

---

## ⚡ 极低资源与内存占用

专为**全天候后台常驻桌面**设计，无需担心吃内存、占 CPU 或拖慢办公与游戏：

| 资源维度 | 表现说明 | 技术实现 |
| --- | --- | --- |
| **安装包体积** | macOS 约 **2.2 MB** / Windows 约 **3.7~4.0 MB** | Rust 原生内核（`Tauri 2`）+ Release 体积优化（`LTO` + `strip`） |
| **主进程内存** | 常驻物理内存仅约 **30 MB** | 复用系统原生 WebView（WKWebView / WebView2），**不捆绑 Chromium 和 Node.js** |
| **前端资源占用** | 全部代码 + 11 帧手绘精灵图总计 **< 700 KB** | 零前端框架（纯原生 JS + 2D Canvas），**无 3D / WebGL / Live2D 显存压力** |
| **CPU 与耗电** | 日常静置 CPU 通常 **< 1%**，几乎无感 | **三档动态帧率调度**：互动 `45 FPS` → 安静陪伴 `12 FPS` → 打盹/休眠 `6 FPS` |
| **网络与后台** | **0 网络请求 / 0 后台上报** | 纯本地离线运行，仅本地持久化陪伴日记与偏好设置 |

> 💡 **关于内存占用的补充说明**：
> - 与传统基于 Electron（自带完整 Chromium 内核，安装包动辄 100+ MB、常驻多进程高内存）或 3D/Live2D 渲染的桌宠相比，本项目仅复用操作系统内置 WebView 渲染轻量 2D 画布，资源开销极小。
> - 在内存充裕的设备上（尤其是 macOS），系统可能会为 WebView 辅助进程按需保留一部分图形/合成缓冲（在活动监视器或任务管理器中可能看到系统 WebView 子进程占用几十 MB 至更高）；这类内存属于系统级可回收缓存，当系统内存紧张时会自动回收压缩，不会影响日常软件与大型应用流畅运行。
> - 在日常安静陪伴或打盹状态下，渲染循环会自动关闭 60Hz `requestAnimationFrame` 唤醒并切换为低频定时器；右键托盘或点击底部 ⚙️ 开启 **省电休眠** 后将锁定 6 FPS 并暂停漫步与粒子特效，笔记本离电续航更友好。

---

## 🛠 本地开发与打包

环境要求：Node.js 20+、Rust Stable（打包桌面端时需要）。

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/luckymlb/chiikawa-pet.git
cd chiikawa-pet
npm install

# 2. 浏览器本地预览
npm run dev

# 3. 启动桌面悬浮桌宠（macOS / Windows）
npm run tauri:dev

# 4. 打包当前平台发行版
npm run tauri:build
```

Windows 发行版也可通过本仓库内置的 GitHub Actions（`.github/workflows/build-windows.yml`）自动构建。

---

## 📄 说明与致敬

本项目为开源非商业同人桌面宠物，角色形象灵感致敬 Nagano 老师作品《ちいかわ（Chiikawa）》，仅供个人学习与治愈陪伴使用。

如果这只小吉伊有治愈到你，欢迎点一颗 ⭐ **Star** 支持一下！
