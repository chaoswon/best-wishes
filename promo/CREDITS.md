# Credits / 素材来源

这支宣传片是 **Starlit Gift（把祝福，点亮成一棵树）** 的演示片。片中的照片是公开图库素材，仅用于演示产品中的「回忆相册 / 树上照片」效果；真实产品使用的是收礼人自己的照片。

## 照片 / Demo photos

所有照片均来自 Pexels 或 Unsplash，遵循各自图库的免费使用许可。画面中未使用用户上传的样张。

| 用途 | 文件 | 来源 |
| --- | --- | --- |
| 圣诞灯下的手 | `assets/photos/px-10105388.jpg` | [Pexels 10105388](https://www.pexels.com/photo/close-up-photo-of-christmas-lights-near-couple-s-hands-10105388/) · Doralin Tunas |
| 雨夜街头 | `assets/photos/px-14936642.jpg` | [Pexels 14936642](https://www.pexels.com/photo/couple-walking-in-rain-in-city-at-night-14936642/) · Valentin Angel Fernandez |
| 圣诞树旁的两个人 | `assets/photos/px-35133821.jpg` | [Pexels 35133821](https://www.pexels.com/photo/cozy-christmas-couple-by-tree-with-lights-35133821/) · Galina Kolonitskaia |
| 树下拥抱 | `assets/photos/px-29897469.jpg` | [Pexels 29897469](https://www.pexels.com/photo/couple-embracing-by-christmas-tree-at-night-29897469/) · eduardo199o9 |
| 雪天咖啡馆窗 | `assets/photos/px-36278807.jpg` | [Pexels 36278807](https://www.pexels.com/photo/cozy-coffee-shop-on-a-snowy-brooklyn-day-36278807/) · Yura Forrat |
| 节日人海 | `assets/photos/px-6249735.jpg` | [Pexels 6249735](https://www.pexels.com/photo/unrecognizable-couple-enjoying-christmas-holidays-on-street-6249735/) · Ryutaro Tsukata |
| 手比心 | `assets/photos/snow-couple.jpg` | [Unsplash · Y S (@santonii)](https://unsplash.com/photos/a-person-making-a-heart-shape-with-their-hands-ub1dEe1fJ-E) |
| 礼物（备用） | `assets/photos/px-1687049.jpg` | [Pexels 1687049](https://www.pexels.com/photo/person-holding-gift-box-with-red-ribbon-beside-string-lights-1687049/) · freestocks.org |

## 音乐 / Music

- 曲目：**《平安夜 · 炉边钢琴》**，来自本项目 `src/audio/silent-night-piano.mp3`。
- 旋律：*Stille Nacht*（Silent Night），Franz Xaver Gruber，公有领域。
- 钢琴音色：Alexander Holm 的 **Salamander Grand Piano** 采样，经 Tone.js 音频移调、剪辑和混音；采样说明：[tonejs.github.io/audio/salamander](https://tonejs.github.io/audio/salamander/README) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。
- 片中的 whoosh、impact、chime、shutter、ribbon 等音效由 `audio.py` 用 numpy/scipy 合成，没有使用音乐生成模型。

## H5 动感版音乐 / H5 soundtrack

- 60 秒 H5 全流程版（`starlit-gift-h5-1080p.mp4`）使用 **120 BPM 电子配乐 + UI 音效**，全部由 `h5_audio.py` 用 numpy/scipy 合成：kick、snare、hat、sub bass、pluck arp、pad、lead、riser、impact，以及点击、打字、照片 pop、成功 chime、复制 toast、快门、流星 whoosh 等。
- 没有使用文生音乐模型，也没有引用外部商业曲库。
- 前一支 53.6 秒电影感版本仍使用项目自己的《平安夜 · 炉边钢琴》，见下文。

## 字体 / Fonts

- **Cormorant Garamond**、**Inter**：SIL Open Font License，来自 Google Fonts，已本地化到 `assets/fonts/`。
- 中文标题：**Songti SC**（macOS 系统字体），用于片名、章节标题与照片说明。
- HUD / 时间码：**Inter**。

## 制作 / Production

- 画面：Canvas 2D 逐帧确定性渲染（`starlit.html` + `js/`），Playwright + Chromium 截图，FFmpeg 编码。
- 没有使用文生图、文生视频或文生音乐模型。
- 片中所有手势（张掌、握拳、捏合、放开、挥手）、粒子树、流星雨、许愿文字、礼盒与照片卡均为代码绘制。
