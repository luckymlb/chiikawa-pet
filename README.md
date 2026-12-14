<div align="center">

<img src="./src/assets/sprites/classic/happy.png" width="128" alt="Chiikawa Pet" />

# 🐾 吉伊桌面宠物 · Chiikawa Pet

**超轻量、手绘治愈风吉伊（ちいかわ）桌面宠物 — 支持 macOS & Windows 透明悬浮**

[![Release](https://img.shields.io/github/v/release/luckymlb/chiikawa-pet?style=flat-square&color=ff8fa8&label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC)](https://github.com/luckymlb/chiikawa-pet/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-6c8cff?style=flat-square)](#%EF%B8%8F-%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD%E5%AE%89%E8%A3%85)
[![Tauri 2](https://img.shields.io/badge/Built%20with-Tauri%202-24C8DB?style=flat-square&logo=tauri&logoColor=white)](https://tauri.app/)
[![Size](https://img.shields.io/badge/%E5%AE%89%E8%A3%85%E5%8C%85-~2--4MB-88c999?style=flat-square)](#%EF%B8%8F-%E7%9B%B4%E6%8E%A5%E4%B8%8B%E8%BD%BD%E5%AE%89%E8%A3%85)
[![Lightweight](https://img.shields.io/badge/%E8%B5%84%E6%BA%90%E5%8D%A0%E7%94%A8-%E6%9E%81%E4%BD%8E%E5%86%85%E5%AD%98%20%7C%20%E9%9D%99%E7%BD%AECPU%3C1%25-ffb3c6?style=flat-square)](#-极低资源与内存占用)

[⬇️ 前往 Releases 直接下载](https://github.com/luckymlb/chiikawa-pet/releases/latest) · [🆕 v1.1.1 更新日志](./CHANGELOG.md) · [✨ 核心玩法](#-核心玩法与特色) · [⚡ 资源与内存占用](#-极低资源与内存占用) · [🛠 本地开发与打包](#-本地开发与打包)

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
| **macOS (Apple Silicon / M 芯片)** | `Chiikawa-Pet-v1.1.1-macOS-aarch64.dmg` | 双击挂载后拖入「应用程序」即可（约 2.5 MB） |
| **Windows (64位 · 安装版)** | `Chiikawa-Pet-v1.1.1-Windows-x64-Setup.exe` | 中文安装向导，支持快捷方式与卸载（约 4.0 MB） |
| **Windows (64位 · 绿色便携版)** | `Chiikawa-Pet-v1.1.1-Windows-x64-Portable.exe` | 无需安装，双击即运行（约 4.4 MB） |

> 💡 **macOS 首次打开提示「已损坏 / 无法验证开发者」？**  
> 因为开源个人应用未购买苹果开发者签名，在终端执行一次以下命令即可正常打开：
> ```bash
> xattr -cr "/Applications/Chiikawa Pet.app"
> ```

---

## ✨ 核心玩法与特色

### 1. 原汁原味 · 极速轻量
- **手绘纯白吉伊**：Nagano 风格柔和墨线、软 Q 糯米糍弹性挤压动效、双连自然眨眼与 220ms 丝滑姿态淡入过渡。
- **Tauri 2 原生驱动**：无 3D/Live2D 渲染和 Electron 负担，安装包仅 **2.5~4.2 MB**，主进程内存仅约 **30 MB**，静置时 CPU 近乎零占用，支持 **一键省电休眠**（详见 [极低资源与内存占用](#-极低资源与内存占用)）。
- **独立零闪烁贴身副窗**：帮我做决定、陪伴小本本、欧皇抽签与下班设置等大卡片均在独立透明副窗中紧贴吉伊身旁弹出（带漫画指向尖角、自动避让屏幕左右边缘），主窗口零缩放、零闪烁、不遮挡吉伊任何表情与动作。
- **安静陪伴不打扰**：默认静音、无弹窗骚扰；9 分钟不互动后自动进入超慢节奏安静陪伴（打盹、发呆、复习、饭点静默吃小零食，白天偶尔慢悠悠散几步），工作学习零干扰。

### 2. 灵魂桌面互动
- **轻抚 / 轻点头顶** → 眯眼冒爱心与音符 `嘿嘿♪`（双击头顶触发随机惊喜彩蛋）
- **连戳肚子 3 下** → 委屈大眼蓄满泪珠 `哇…哇哇…别戳了…`（再摸摸头就会破涕为笑，戳第 4 下掏讨伐棒反击）
- **按住拖动放回** → 随意拖到屏幕任意角落，拖近屏幕底边自动磁吸贴边
- **鼠标快速晃动 / 点击讨伐棒** → 勇敢但腿抖地掏出**粉色讨伐棒（刺叉）** `呀——!!`
- **4 套专属零食原画立绘** → 🍰 草莓奶油蛋糕 / 🍪 姜饼人 / 🥛 暖暖热牛奶 / 🍜 郎拉面，每种零食都有专属纯白手绘立绘与贴合动效（热牛奶与郎拉面还带柔和热气）
- **📣 好友客串彩蛋** → 点 `🎮 → 📣 喊小伙伴` 召唤原画风 **小八猫（举复古相机贴贴合照 + 闪光灯）** 与 **乌萨奇（呀哈!! 蹦跳送焦糖布丁）**

### 3. 打工人 & 学生党治愈小工具（悬停底部 5 键胶囊 Dock）
- **🎲 吉伊帮我做决定**：内置「🍜 午饭 / 🧋 下午茶 / 🛍️ 买不买」预设与自定义选项记忆，点击拍板时吉伊在身旁举粉色讨伐棒帮你做出选择。
- **🌿 拔草解压小游戏**：随时和吉伊一起在桌面俯身拔 5 簇小草，每局 25% 概率藏有闪光稀有 **🍀 黄金四叶草** 彩蛋。
- **🎁 每日欧皇抽签**：18 支吉伊卡哇原著梗运势签 + 「今日宜」小贴士，加抽带摇签动效且绝不连抽重复。
- **📖 一起打工专注钟 + 🎧 专注轻白噪音**：15 / 25 / 45 分钟番茄钟（随时暂停/继续），内置纯离线合成的 **🌧️ 细雨 / 🔥 壁炉** 轻白噪音伴侣（默认关闭）。
- **💧 喝水护眼 & 🌇 下班倒计时**：可按需开启每 45 分钟喝水提醒、自定义下班时间倒计时，并在 `⏱` 面板实时显示剩余倒计时（默认静默不打扰）。
- **📓 陪伴小本本 & 📝 今日 3 件小事**：记录陪伴天数、互动统计与 7 枚徽章（悬停/轻点查看解锁进度、解锁瞬间祝贺）；内置极简「今日 3 件小事」便签，勾选完成吉伊实时蹦跳鼓掌。
- **🧭 新手引导 & 版本升级导览**：首次安装提供 5 步手把手微引导；老版本升级自动弹出可一键试玩的「新版功能导览」，`⚙️` 面板还支持一键循环切换小/中/大尺寸。

---

## ⚡ 极低资源与内存占用

专为**全天候后台常驻桌面**设计，无需担心吃内存、占 CPU 或拖慢办公与游戏：

| 资源维度 | 表现说明 | 技术实现 |
| --- | --- | --- |
| **安装包体积** | macOS 约 **2.5 MB** / Windows 约 **3.9~4.2 MB** | Rust 原生内核（`Tauri 2`）+ Release 体积优化（`LTO` + `strip`） |
| **主进程内存** | 常驻物理内存仅约 **30 MB** | 复用系统原生 WebView（WKWebView / WebView2），**不捆绑 Chromium 和 Node.js** |
| **前端资源占用** | 全部代码 + 16 帧手绘精灵图总计 **< 1 MB** | 原生 **DOM + CSS 硬件合成** 本体 + **按需唤醒 `0×0` 释放** 透明 Canvas 特效层，**无 3D / WebGL / Live2D 显存压力** |
| **CPU 与耗电** | 日常静置主进程 CPU 约 **0.2%**、WebKit 子进程 **0.0%** | **事件驱动零轮询调度**：静置由系统原生 CSS 合成，仅在眨眼/切态唤醒；主动互动与特效时平滑 `45 FPS` |
| **网络与后台** | **0 网络请求 / 0 后台上报** | 纯本地离线运行，仅本地持久化陪伴日记与偏好设置 |

> 💡 **关于内存占用的补充说明**：
> - 与传统基于 Electron（自带完整 Chromium 内核，安装包动辄 100+ MB、常驻多进程高内存）或 3D/Live2D 渲染的桌宠相比，本项目仅复用操作系统内置 WebView 渲染轻量 2D 画布，资源开销极小。
> - 在内存充裕的设备上（尤其是 macOS），系统可能会为 WebView 辅助进程按需保留一部分图形/合成缓冲（在活动监视器或任务管理器中可能看到系统 WebView 子进程占用几十 MB 至更高）；这类内存属于系统级可回收缓存，当系统内存紧张时会自动回收压缩，不会影响日常软件与大型应用流畅运行。
> - 在日常安静陪伴或打盹状态下，渲染循环完全停止定时重绘与 2D Canvas 调用，仅在眨眼或状态切换时按事件唤醒；右键托盘或点击底部 ⚙️ 开启 **省电休眠** 后将进一步暂停漫步与粒子特效，笔记本离电续航更友好。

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
