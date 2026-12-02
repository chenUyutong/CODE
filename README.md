<p align="center">
  <img src="./apps/web/public/icon-192x192.png" width="80" height="80" alt="CODE 图标" />
</p>

<h1 align="center">CODE</h1>

<p align="center">默认中文的本地 AI 编程工作台</p>

<p align="center">由 <a href="https://github.com/chenUyutong">陈宇童（@chenUyutong）</a> 维护</p>

<p align="center">
  <a href="#从源码运行">从源码运行</a> ·
  <a href="./docs/README.md">项目文档</a> ·
  <a href="./LICENSE">MIT 许可证</a>
</p>

CODE 把 Codex、Claude Code、Cursor 等编程智能体集中在一个界面。你可以在同一处管理会话、查看代码差异和切换 Git 工作树。

## 启动界面

在 **设置 → 外观 → 启动界面** 里，可以预览并选择标准、吊牌、悬浮粒子或魔法光标。吊牌长按下拉后松手即可进入应用，悬浮粒子和魔法光标支持点按进入。

![CODE 外观设置中的四种启动界面及预览按钮](./.github/readme/code-startup.png)

## 从源码运行

安装 [Vite+](https://viteplus.dev/guide/) 后，在终端运行下面的命令启动桌面版。

```sh
git clone https://github.com/chenUyutong/CODE.git
cd CODE
vp i
vp run dev:desktop
```

网页版可运行 `vp run dev`，然后打开终端给出的配对链接。使用前请先安装并登录至少一个受支持的编程智能体。 [智能体配置](./docs/user/install.md#providers)

## 项目来源与许可

CODE 是基于 T3 Code 源码独立维护的非官方分支，与 T3 Tools, Inc. 无隶属关系。 [上游源码](https://github.com/pingdotgg/t3code)

源码采用 MIT 许可证，保留上游版权声明。 [MIT 许可证](./LICENSE) · [上游商标政策](./TRADEMARK.md)
