import { validationMessages } from "../scripts/validation-messages.js";

const languages = new Set(["en", "zh"]);
const storageKey = "academic-admin-language";

const messages = {
  en: {
    adminTitle: "Content Admin",
    language: "Language",
    english: "English",
    chinese: "中文",
    "站点与个人资料": "Site & Profile",
    "联系方式": "Contact",
    "研究方向": "Research",
    "论文": "Publications",
    "合作作者库": "Author Directory",
    "教育经历": "Education",
    "项目": "Projects",
    "相关资源": "Resources",
    "所有更改均已保存": "All changes saved",
    "有未保存的更改": "Unsaved changes",
    "正在保存…": "Saving…",
    "已保存": "Saved",
    "图片已压缩，等待保存": "Image compressed; waiting to save",
    "本地内容管理": "Local Content Admin",
    "内容分区": "Content sections",
    "预览": "Preview",
    "保存": "Save",
    "修改会先保留在当前页面，点击保存后才写入本地文件。": "Changes stay on this page until you click Save.",
    "无法保存，请检查：": "Cannot save. Please check:",
    "站点信息": "Site Information",
    "个人资料": "Profile",
    "页面标题": "Page title",
    "页面描述": "Page description",
    "用于浏览器标题、搜索摘要和社交分享元数据。": "Used for the browser title, search summaries, and social sharing metadata.",
    "姓名缩写": "Initials",
    "姓名": "Name",
    "身份与方向": "Role",
    "个人简介": "Introduction",
    "头像替代文本": "Portrait alt text",
    "头像轮播": "Portrait carousel",
    "添加头像": "Add portrait",
    "至少保留两张图片。新增后请立即拖拽上传或填写已有路径。": "Keep at least two images. Upload or enter an existing path after adding one.",
    "头像": "Portrait",
    "首页栏目顺序": "Homepage section order",
    "显示栏目": "Show section",
    "栏目标题": "Section title",
    "栏目设置": "Section settings",
    "显示此栏目": "Show this section",
    "封面图片": "Poster image",
    "图片替代文本": "Image alt text",
    "动态媒体": "Motion media",
    "移除": "Remove",
    "添加": "Add",
    "类型": "Type",
    "图片": "Image",
    "视频": "Video",
    "媒体路径": "Media path",
    "静态图片可拖拽上传；GIF、SVG、MP4、WebM 请填写路径": "Drop static images to upload; enter paths for GIF, SVG, MP4, or WebM.",
    "上传静态图片": "Upload static image",
    "JPEG、PNG、WebP · 最长边 2000px · WebP 82%": "JPEG, PNG, WebP · max edge 2000px · WebP 82%",
    "暂无图片": "No image",
    "相对 public/ 的路径": "Path relative to public/",
    "拖拽图片到这里": "Drop an image here",
    "或点击选择文件": "or click to choose a file",
    "取消待上传": "Cancel pending upload",
    "待保存：": "Pending save: ",
    "上移": "Move up",
    "下移": "Move down",
    "拖拽排序": "Drag to reorder",
    "复制": "Duplicate",
    "删除": "Delete",
    "新增": "Add",
    "暂无条目": "No entries",
    "显示": "Show",
    "邮箱": "Email",
    "教育邮箱": "Education email",
    "个人邮箱": "Personal email",
    "地址": "Address",
    "图标": "Icon",
    "ID": "ID",
    "学术链接": "Academic links",
    "名称": "Name",
    "链接": "Link",
    "平台标识": "Platform ID",
    "社交链接": "Social links",
    "账号": "Account",
    "二维码（可选）": "QR code (optional)",
    "二维码替代文本": "QR code alt text",
    "研究方向简介": "Research area description",
    "关键词": "Keywords",
    "配图": "Image",
    "配图替代文本": "Image alt text",
    "添加作者": "Add author",
    "统一维护作者姓名和个人主页。论文只引用这里的作者，修改一次即可同步到所有论文。": "Maintain author names and homepages here. Publications reference this directory, so one edit updates every paper.",
    "主页链接": "Homepage URL",
    "作者顺序": "Author order",
    "从合作作者库选择作者；姓名和主页请到“合作作者库”统一修改。": "Choose authors from the directory; edit names and homepages in the Author Directory.",
    "请选择作者": "Select an author",
    "未选择作者": "No author selected",
    "作者": "Author",
    "共同第一作者": "Co-first author",
    "相关链接": "Related links",
    "添加链接": "Add link",
    "论文列表": "Publication list",
    "年份": "Year",
    "发表简称": "Venue abbreviation",
    "标题链接": "Title URL",
    "标题": "Title",
    "发表场所": "Venue",
    "说明": "Note",
    "预览媒体": "Preview media",
    "论文正文": "Paper body",
    "Markdown 文件路径（可选）": "Markdown file path (optional)",
    "预览项目页": "Preview project page",
    markdownInlineHint: "Use **bold**, *italic*, ~~strikethrough~~, [label](https://...), `code`, and $...$ or \\(...\\) formulas. Display formulas belong in the paper body.",
    paperMarkdownHint: "Edit and save a .md file under src/papers/ in your code editor, then enter its path here. Start headings at ##; use $$...$$ or \\[...\\] for display formulas and /content/... for images. Leave empty to keep the current introduction.",
    paperProjectHint: "Markdown bodies are available for the three existing /papars/* project pages. Set the title URL to one of those pages to preview it.",
    "经历亮点": "Highlights",
    "亮点": "Highlight",
    "内容": "Content",
    "开始年月": "Start month",
    "结束年月": "End month",
    "学校": "Institution",
    "学位": "Degree",
    "学院": "College",
    "学校链接": "Institution URL",
    "学校标志": "Institution logo",
    "标志替代文本": "Logo alt text",
    "项目列表": "Project list",
    "简介": "Description",
    "资源页面": "Resources page",
    "浏览器标题": "Browser title",
    "页面介绍": "Page introduction",
    "资源分类与首页资源卡片由下方统一管理。": "Resource categories and homepage cards are managed together below.",
    "资源分类": "Resource categories",
    "资源": "Resource",
    "分类": "Category",
    "新增分类": "Add category",
    "分类条目": "Category entries",
    "新增资源": "Add resource",
    "显示分类": "Show category",
    "分类标题": "Category title",
    "分类简介": "Category description",
    "One item per line": "One item per line",
    "每行一项": "One item per line",
    "YYYY-MM": "YYYY-MM",
    "保存失败": "Save failed",
    "图片上传失败": "Image upload failed",
    "仅支持 JPEG、PNG 和 WebP 图片": "Only JPEG, PNG, and WebP images are supported",
    "原图不能超过 25MB": "The original image cannot exceed 25 MB",
    "当前浏览器无法生成 WebP 图片": "This browser cannot generate WebP images",
    "预览只显示最后一次保存的内容，仍要打开吗？": "Preview shows the last saved content. Open it anyway?",
    "此列表至少需要保留 {count} 项": "This list must keep at least {count} items",
    "无法删除仍被论文引用的作者：{references}": "Cannot delete an author still referenced by publications: {references}",
    "确定删除这一项吗？相关图片文件不会被删除。": "Delete this item? Related image files will not be deleted.",
    "无法读取内容": "Unable to read content",
    "请通过 npm run dev 启动并访问本地地址。": "Run npm run dev and open the local address.",
    methodNotAllowed: "Method not allowed",
    sameOriginOnly: "Local same-origin requests only",
    webpOnly: "Only WebP uploads are accepted",
    invalidWebp: "Invalid WebP image",
    invalidUploadPath: "Invalid upload path",
    invalidJson: "The request body must contain valid JSON",
    imageProcessing: "Processing image…",
    "选择图片": "Choose an image",
    "也可拖拽图片到这里": "Or drag an image here",
    requestTooLarge: "Request is too large",
    localAdminRequestFailed: "Local admin request failed",
    contentValidationFailed: "Content validation failed",
    contentConflict: "Content changed on disk. Copy your edits before reloading this editor.",
    imageUploadFailed: "Image upload failed",
    saveFailed: "Save failed",
    imageType: "Only JPEG, PNG, and WebP images are supported",
    imageSize: "The original image cannot exceed 25 MB",
    webpCreate: "This browser cannot create a WebP image",
    previewConfirm: "Preview shows the last saved content. Open it anyway?",
    previewSaved: "Preview saved site",
    deleteConfirm: "Delete this item? Related image files will not be deleted.",
    minItems: "This list must keep at least {count} items",
    authorInUse: "Cannot delete an author still referenced by publications: {references}",
    fatalSeparator: "<br />Run <code>npm run dev</code> and open the local address.",
  },
  zh: {
    adminTitle: "内容管理",
    markdownInlineHint: "使用 **bold**、*italic*、~~strikethrough~~、[label](https://...)、`code`，以及 $...$ 或 \\(...\\) 行内公式。独立公式请放在论文正文中。",
    paperMarkdownHint: "在代码编辑器中编辑并保存 src/papers/ 下的 .md 文件，再填写文件路径。标题从 ## 开始；独立公式使用 $$...$$ 或 \\[...\\]，图片使用 /content/... 路径。留空保留当前介绍。",
    paperProjectHint: "Markdown 正文用于现有三个 /papars/* 项目页。将标题链接设为其中一个页面即可预览。",
    language: "语言",
    english: "English",
    chinese: "中文",
    imageUploadFailed: "图片上传失败",
    saveFailed: "保存失败",
    imageType: "仅支持 JPEG、PNG 和 WebP 图片",
    imageSize: "原图不能超过 25MB",
    webpCreate: "当前浏览器无法生成 WebP 图片",
    previewConfirm: "预览只显示最后一次保存的内容，仍要打开吗？",
    previewSaved: "预览已保存站点",
    deleteConfirm: "确定删除这一项吗？相关图片文件不会被删除。",
    minItems: "此列表至少需要保留 {count} 项",
    authorInUse: "无法删除仍被论文引用的作者：{references}",
    "One item per line": "每行一项",
    methodNotAllowed: "不支持此请求方法",
    sameOriginOnly: "只允许本地同源请求",
    webpOnly: "只接受 WebP 上传",
    invalidWebp: "无效的 WebP 图片",
    invalidUploadPath: "无效的上传路径",
    invalidJson: "请求正文必须是有效的 JSON",
    imageProcessing: "正在处理图片…",
    requestTooLarge: "请求过大",
    localAdminRequestFailed: "本地管理请求失败",
    contentValidationFailed: "内容校验失败",
    contentConflict: "磁盘上的内容已更改。请复制当前修改，再重新加载编辑器。",
    fatalSeparator: "<br />请运行 <code>npm run dev</code> 并打开本地地址。",
  },
};

const validationZh = {
  requiredString: "必须是非空字符串",
  string: "必须是字符串",
  nonEmptyArray: "必须是非空数组",
  boolean: "必须是 true 或 false",
  identifier: "必须使用小写字母、数字和连字符",
  array: "必须是数组",
  object: "必须是对象",
  duplicateId: "ID 重复：{id}",
  relativeAsset: "必须是相对于 public/ 的路径，且不能包含 ..",
  outsidePublic: "解析结果位于 public/ 外部",
  missingAsset: "文件不存在：public/{value}",
  assetList: "必须是至少包含两个资源的数组",
  duplicateAsset: "不能包含重复项",
  whitespace: "不能有首尾空格",
  httpOnly: "必须使用 http 或 https",
  validUrl: "必须是有效 URL",
  noSchemeRelative: "不允许使用协议相对 URL",
  validEmail: "必须是有效邮箱地址",
  dateFormat: "必须使用 YYYY-MM；允许 20XX/20XY 占位符",
  chronological: "不能早于开始日期",
  motionType: "必须是 image 或 video",
  motionSourceType: "扩展名与 {type} 类型不匹配",
  missingUiLabel: "缺少 ui.{key} 标签",
  exactlyResearchItems: "必须恰好包含三个启用的条目",
  yearFormat: "必须是四位年份或 20XX/20XY 占位符",
  unknownAuthor: "未知作者：{id}",
  duplicateAuthor: "作者重复：{id}",
  missingPublicationPage: "请将一篇论文的标题链接设为 /papars/{slug}/",
  duplicatePublicationPage: "另一篇论文已使用 /papars/{slug}/",
  atLeastOneView: "必须至少包含一个启用的分类",
  atLeastOneItem: "必须至少包含一个启用的条目",
  unsupportedChoice: "不支持的值：{value}",
  defaultChoice: "必须存在于 {field}",
  modeOrder: "必须按顺序包含 auto、light、dark",
  unsupportedSection: "不支持的栏目：{id}",
  resourceIds: "ID 和顺序必须与首页资源栏目一致",
  resourceEnabled: "必须与对应的首页资源保持一致",
  reservedViewId: "与页面保留锚点冲突：{id}",
  missingSection: "缺少栏目：{id}",
  legacyLanguageField: "不支持语言字段：{key}",
  markdownPath: "必须指定直接位于 src/papers/ 下的 .md 文件；路径无效：{source}",
  markdownMissing: "Markdown 文件不存在：{source}",
  markdownRead: "无法读取 Markdown 文件：{source}",
  markdownProjectPage: "Markdown 正文需要关联现有 /papars/* 项目页之一",
  markdownFormula: "{source} 中的公式无效：{message}",
  markdownInlineMath: "{source} 只支持行内公式；独立公式请放在论文正文中",
  markdownHeading: "{source} 中的标题必须从 ## 开始；页面已有一级标题",
  markdownImage: "{source} 中的图片必须使用 /content/... 路径；图片路径无效：{value}",
  markdownImageDimensions: "无法读取 {source} 中的 WebP 尺寸：{value}",
  markdownAnchor: "{source} 中的论文锚点重复：{value}",
  markdownReferenceTarget: "{source} 中的交叉引用目标不存在：{value}",
  markdownFigureLayout: "{source} 中的图片布局无效：{value}",
  markdownFigureParagraph: "{source} 中的并排图片必须紧邻在文字段落之后：{value}",
};

const interpolate = (value, params = {}) =>
  value.replaceAll(/\{(\w+)\}/g, (_, key) => String(params[key] ?? `{${key}}`));

const readStoredLanguage = () => {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
};

const browserLanguage = () =>
  navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";

let currentLanguage = languages.has(readStoredLanguage())
  ? readStoredLanguage()
  : browserLanguage();

export const t = (key, params = {}) => {
  const value = messages[currentLanguage][key]
    ?? (currentLanguage === "zh" && /[\u4e00-\u9fff]/u.test(key) ? key : messages.en[key])
    ?? key;
  return interpolate(value, params);
};

export const getLanguage = () => currentLanguage;

export const setLanguage = (next) => {
  if (!languages.has(next)) return currentLanguage;
  currentLanguage = next;
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // The preference is optional when storage is unavailable.
  }
  document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  document.title = t("adminTitle");
  return currentLanguage;
};

export const formatAdminValidationError = (error) => {
  if (typeof error === "string") return error;
  const code = error.code || error.key;
  const template = currentLanguage === "zh"
    ? validationZh[code] || messages.zh[code]
    : validationMessages[code] || messages.en[code];
  const text = interpolate(template || code || "validation failed", error.params);
  return error.field ? `${error.field}: ${text}` : text;
};

export const formatServerError = (code) =>
  messages[currentLanguage][code] || messages.en[code] || code;

setLanguage(currentLanguage);
