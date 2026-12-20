# WHUPano · GitHub Pages 静态站点

此包对应 WHUPano 公开版 v15。网站使用相对路径，不依赖 Sites 服务，也不需要编译。

## 放到现有主页

1. 在单独的目录里解压 ZIP，将整个 `whupano/` 文件夹复制到主页的静态发布目录中。保留目录内的文件名和大小写。
2. 在主页添加链接 `<a href="./whupano/">WHUPano</a>`，随主页一起提交和发布。
3. 如果主页地址为 `https://用户名.github.io/`，相册地址就是 `https://用户名.github.io/whupano/`。

如果想把相册本身用作独立首页，可将 `whupano/` 内的所有文件和子目录放到空的发布目录。已有首页时，建议保留上面的子目录结构。

## 文件

- `whupano/index.html`、`style.css` 和 `gallery.js` 包含页面、内嵌 SVG 图标、样式与交互。
- `whupano/manifest.json` 记录 1,274 个场景的预览路径、光照指标与拍摄参数。
- `whupano/erp/` 与 `whupano/balls/` 各含 1,274 张 512 × 256 的 WebP 预览。两个目录均按 indoor 和 outdoor 分类。
- `tools/prepare_site.py` 是素材整理脚本，仅供维护参考。重新生成索引需要另备原始 CR2、PTGui 工程、分析表和已渲染预览等输入。发布静态网站时无需上传或运行它。

## 本地查看

在解压目录中运行 `python3 -m http.server 8000 --bind 127.0.0.1`，浏览器打开 `http://127.0.0.1:8000/whupano/`。页面通过 fetch 读取场景索引，直接双击 HTML 文件可能无法加载。

网站保留数据申请邮箱 syshen@whu.edu.cn。包中含全部网站预览素材，不含原始摄影数据、HDR/EXR 或 4K 后处理文件。
