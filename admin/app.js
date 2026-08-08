const app = document.querySelector("#admin-app");
const pendingUploads = new Map();
const acceptedImages = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 25 * 1024 * 1024;
const navigation = [
  ["basics", "站点与个人资料"],
  ["contact", "联系方式"],
  ["research", "研究方向"],
  ["publications", "论文"],
  ["authors", "合作作者库"],
  ["education", "教育经历"],
  ["projects", "项目"],
  ["resources", "相关资源"],
];

let content;
let activeView = "basics";
let dirty = false;
let saving = false;
let saveMessage = "所有更改均已保存";
let validationErrors = [];
let draggedItem;

const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const pathParts = (path) => path.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

const valueAt = (path) =>
  pathParts(path).reduce((value, part) => value?.[part], content);

const setAt = (path, value) => {
  const parts = pathParts(path);
  const last = parts.pop();
  const parent = parts.reduce((current, part, index) => {
    if (current[part] === undefined) {
      current[part] = typeof parts[index + 1] === "number" ? [] : {};
    }
    return current[part];
  }, content);
  parent[last] = value;
};

const sectionIndex = (id) => content.sections.findIndex((section) => section.id === id);
const sectionPath = (id) => `sections.${sectionIndex(id)}`;
const newId = (kind) => `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const markDirty = (message = "有未保存的更改") => {
  dirty = true;
  saveMessage = message;
  updateToolbar();
};

const updateToolbar = () => {
  const state = document.querySelector("[data-save-state]");
  const save = document.querySelector("[data-action='save']");
  if (state) {
    state.textContent = saving ? "正在保存…" : saveMessage;
    state.dataset.dirty = String(dirty);
  }
  if (save) save.disabled = saving || !dirty;
};

const inputField = (label, path, options = {}) => {
  const value = valueAt(path) ?? "";
  return `<label class="field"><span class="field-label">${escapeHtml(label)}</span><input class="input" type="${options.type || "text"}" data-path="${escapeHtml(path)}" value="${escapeHtml(value)}" placeholder="${escapeHtml(options.placeholder || "")}" />${options.hint ? `<span class="field-hint">${escapeHtml(options.hint)}</span>` : ""}</label>`;
};

const textField = (label, path, options = {}) => {
  const value = valueAt(path) ?? "";
  return `<label class="field"><span class="field-label">${escapeHtml(label)}</span><textarea class="textarea" rows="${options.rows || 3}" data-path="${escapeHtml(path)}"${options.list ? ' data-value-kind="list"' : ""} placeholder="${escapeHtml(options.placeholder || "")}">${escapeHtml(options.list ? value.join("\n") : value)}</textarea>${options.hint ? `<span class="field-hint">${escapeHtml(options.hint)}</span>` : ""}</label>`;
};

const localizedField = (label, path, options = {}) =>
  `<div class="localized-field">${options.textarea ? textField(`${label} · 中文`, `${path}.zh`, options) : inputField(`${label} · 中文`, `${path}.zh`, options)}${options.textarea ? textField(`${label} · English`, `${path}.en`, options) : inputField(`${label} · English`, `${path}.en`, options)}</div>`;

const localizedListField = (label, path) =>
  `<div class="localized-field">${textField(`${label} · 中文`, `${path}.zh`, { list: true, rows: 3, hint: "每行一项" })}${textField(`${label} · English`, `${path}.en`, { list: true, rows: 3, hint: "One item per line" })}</div>`;

const switchField = (label, path) =>
  `<label class="switch-field"><input type="checkbox" data-path="${escapeHtml(path)}"${valueAt(path) ? " checked" : ""} /><span>${escapeHtml(label)}</span></label>`;

const selectField = (label, path, choices) => {
  const value = valueAt(path);
  return `<label class="field"><span class="field-label">${escapeHtml(label)}</span><select class="select" data-path="${escapeHtml(path)}">${choices.map(([choice, text]) => `<option value="${escapeHtml(choice)}"${choice === value ? " selected" : ""}>${escapeHtml(text)}</option>`).join("")}</select></label>`;
};

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const errorPath = (error) =>
  error.split(":")[0].replaceAll(/\[(\d+)\]/g, ".$1");

const viewForPath = (path) => {
  if (path.startsWith("resourcePage")) return "resources";
  if (path.startsWith("authors")) return "authors";
  const match = path.match(/^sections\.(\d+)/);
  return match ? content.sections[Number(match[1])]?.id || "basics" : "basics";
};

const validationItem = (error) => {
  const path = errorPath(error);
  const locatable = /^(site|profile|authors|sections|resourcePage)(?:\.|$)/.test(path);
  return locatable
    ? `<button type="button" data-action="locate-error" data-error-path="${escapeHtml(path)}">${escapeHtml(error)}</button>`
    : escapeHtml(error);
};

const mediaField = (label, path) => {
  const value = valueAt(path) ?? "";
  const pending = pendingUploads.get(value);
  const preview = pending?.preview || (value && !value.startsWith("__pending__") ? `/${value.replace(/^\.\//, "")}` : "");
  const meta = pending
    ? `${pending.originalWidth} × ${pending.originalHeight} → ${pending.width} × ${pending.height} · ${formatBytes(pending.originalSize)} → ${formatBytes(pending.blob.size)}`
    : "JPEG、PNG、WebP · 最长边 2000px · WebP 82%";
  return `<div class="media-field"><div class="media-preview">${preview ? `<img src="${escapeHtml(preview)}" alt="" />` : "暂无图片"}</div><div><label class="field"><span class="field-label">${escapeHtml(label)}</span>${pending ? `<input class="input" value="待保存：${escapeHtml(pending.name)}" disabled />` : `<input class="input" data-path="${escapeHtml(path)}" value="${escapeHtml(value)}" placeholder="相对 public/ 的路径" />`}</label><div class="drop-zone" tabindex="0" role="button" data-media-path="${escapeHtml(path)}"><strong>拖拽图片到这里</strong><span>或点击选择文件</span><span class="media-meta">${escapeHtml(meta)}</span><input type="file" accept="image/jpeg,image/png,image/webp" data-file-path="${escapeHtml(path)}" hidden /></div>${pending ? `<button class="icon-button button--danger" type="button" data-action="cancel-upload" data-marker="${escapeHtml(value)}">取消待上传</button>` : ""}</div></div>`;
};

const panel = (title, body, description = "") =>
  `<section class="panel"><h2 class="panel-title">${escapeHtml(title)}</h2>${description ? `<p class="panel-description">${escapeHtml(description)}</p>` : ""}${body}</section>`;

const itemTitle = (item, fallback) =>
  item.title?.zh || item.title?.en || item.zh || item.en || item.institution?.zh || item.name || item.label || item.address || fallback;

const itemCard = ({ listPath, index, title, body, min = 0, duplicate = true, removable = true }) =>
  `<article class="item-card" data-list-path="${escapeHtml(listPath)}" data-index="${index}"><div class="item-toolbar"><strong class="item-title">${escapeHtml(title)}</strong><button class="icon-button" type="button" data-action="move-up" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="上移"${index === 0 ? " disabled" : ""}>↑</button><button class="icon-button" type="button" data-action="move-down" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="下移"${index === valueAt(listPath).length - 1 ? " disabled" : ""}>↓</button><button class="icon-button drag-handle" type="button" draggable="true" data-drag-handle data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="拖拽排序">⋮⋮</button>${duplicate ? `<button class="icon-button" type="button" data-action="duplicate" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="复制">⧉</button>` : ""}${removable ? `<button class="icon-button button--danger" type="button" data-action="delete" data-list-path="${escapeHtml(listPath)}" data-index="${index}" data-min="${min}" aria-label="删除">×</button>` : ""}</div><div class="item-body">${body}</div></article>`;

const listEditor = ({ title, path, template, renderItem, description = "", min = 0, addLabel = "新增" }) => {
  const items = valueAt(path);
  return `<section class="list-editor"><div class="list-heading"><div><h2>${escapeHtml(title)}</h2>${description ? `<p class="panel-description">${escapeHtml(description)}</p>` : ""}</div>${template ? `<button class="button" type="button" data-action="add" data-list-path="${escapeHtml(path)}" data-template="${escapeHtml(template)}">${escapeHtml(addLabel)}</button>` : ""}</div>${items.length ? items.map((item, index) => renderItem(item, index, min)).join("") : '<div class="empty-state">暂无条目</div>'}</section>`;
};

const advanced = (body) => `<details class="sublist"><summary>高级字段</summary><div class="field-grid">${body}</div></details>`;

const sectionSettings = (id) => {
  const path = sectionPath(id);
  return panel("栏目设置", `${switchField("显示此栏目", `${path}.enabled`)}${localizedField("栏目标题", `${path}.title`)}`);
};

const teaserEditor = (path) => {
  const motion = valueAt(`${path}.motion`);
  return `${mediaField("封面图片", `${path}.poster`)}${localizedField("图片替代文本", `${path}.alt`)}<div class="sublist"><div class="list-heading"><h2>动态媒体</h2>${motion ? `<button class="button button--danger" type="button" data-action="remove-motion" data-target-path="${escapeHtml(`${path}.motion`)}">移除</button>` : `<button class="button" type="button" data-action="add-motion" data-target-path="${escapeHtml(`${path}.motion`)}" data-poster-path="${escapeHtml(`${path}.poster`)}">添加</button>`}</div>${motion ? `<div class="field-grid">${selectField("类型", `${path}.motion.type`, [["image", "图片"], ["video", "视频"]])}${inputField("媒体路径", `${path}.motion.src`, { hint: "静态图片可拖拽上传；GIF、SVG、MP4、WebM 请填写路径" })}</div>${mediaField("上传静态图片", `${path}.motion.src`)}` : ""}</div>`;
};

const templates = {
  email: () => ({ id: newId("email"), enabled: true, type: "personal", address: "name@example.com", icon: "icons/gmail.svg" }),
  academicLink: () => ({ id: newId("link"), enabled: true, platform: "website", label: "Website", href: "", icon: "icons/github.svg" }),
  socialLink: () => ({ id: newId("social"), enabled: true, platform: "social", label: "Social", href: "", icon: "icons/x.svg", qr: "", account: "" }),
  research: () => ({ id: newId("research"), enabled: true, title: { zh: "新研究方向", en: "New research area" }, keywords: { zh: ["关键词"], en: ["Keyword"] }, description: { zh: "研究方向简介", en: "Research area description" }, image: { src: "content/shared/teaser-placeholder.svg", alt: { zh: "研究方向示意图", en: "Research area illustration" } } }),
  publication: () => ({ id: newId("publication"), enabled: true, year: String(new Date().getFullYear()), title: { zh: "新论文", en: "New publication" }, titleUrl: "", authors: [{ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }], venue: { zh: "会议或期刊", en: "Conference or journal" }, note: { zh: "论文", en: "Publication" }, links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: { zh: "论文预览图", en: "Publication preview" } } }),
  author: () => ({ id: newId("author"), name: "Author", href: "" }),
  publicationAuthor: () => ({ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }),
  link: () => ({ id: newId("link"), label: "Link", href: "" }),
  education: () => ({ id: newId("education"), enabled: true, startDate: "2024-09", endDate: "2025-06", institution: { zh: "学校名称", en: "Institution" }, degree: { zh: "学位", en: "Degree" }, detail: { zh: "专业或方向", en: "Programme or field" }, highlights: [], logo: "content/education/education-logo-1.svg", logoAlt: { zh: "学校标志", en: "Institution logo" }, institutionUrl: "" }),
  highlight: () => ({ id: newId("highlight"), text: { zh: "经历亮点", en: "Highlight" }, href: "" }),
  project: () => ({ id: newId("project"), enabled: true, title: { zh: "新项目", en: "New project" }, titleUrl: "", description: { zh: "项目简介", en: "Project description" }, links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: { zh: "项目预览图", en: "Project preview" } } }),
  resourceView: () => ({ id: newId("resource"), enabled: true, title: { zh: "新资源分类", en: "New resource category" }, description: { zh: "分类简介", en: "Category description" }, items: [{ id: newId("resource-item"), enabled: true, title: { zh: "新资源", en: "New resource" }, description: { zh: "资源简介", en: "Resource description" }, href: "" }] }),
  resourceItem: () => ({ id: newId("resource-item"), enabled: true, title: { zh: "新资源", en: "New resource" }, description: { zh: "资源简介", en: "Resource description" }, href: "" }),
  portrait: () => "",
};

const renderBasics = () => {
  const portraitsPath = "profile.portrait.sources";
  const portraitList = listEditor({
    title: "头像轮播",
    path: portraitsPath,
    template: "portrait",
    min: 2,
    addLabel: "添加头像",
    description: "至少保留两张图片。新增后请立即拖拽上传或填写已有路径。",
    renderItem: (_item, index, min) => itemCard({ listPath: portraitsPath, index, min, duplicate: false, title: `头像 ${index + 1}`, body: mediaField("图片", `${portraitsPath}.${index}`) }),
  });
  const sections = listEditor({
    title: "首页栏目顺序",
    path: "sections",
    renderItem: (section, index) => itemCard({ listPath: "sections", index, title: section.title.zh, duplicate: false, removable: false, body: `${switchField("显示栏目", `sections.${index}.enabled`)}${localizedField("栏目标题", `sections.${index}.title`)}${advanced(inputField("栏目 ID", `sections.${index}.id`, { hint: "固定结构，不建议修改" }))}` }),
  });
  return `${panel("站点信息", `${localizedField("页面标题", "site.title")}${localizedField("页面描述", "site.description", { textarea: true })}`, "用于浏览器标题、搜索摘要和社交分享元数据。")}${panel("个人资料", `${inputField("姓名缩写", "profile.initials")}${localizedField("姓名", "profile.name")}${localizedField("身份与方向", "profile.role")}${localizedField("个人简介", "profile.introduction", { textarea: true, rows: 5 })}${localizedField("头像替代文本", "profile.portrait.alt")}`)}${portraitList}${sections}`;
};

const renderContact = () => {
  const base = sectionPath("contact");
  const emails = listEditor({ title: "邮箱", path: `${base}.emails`, template: "email", renderItem: (item, index) => { const path = `${base}.emails.${index}`; return itemCard({ listPath: `${base}.emails`, index, title: item.address, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${selectField("类型", `${path}.type`, [["education", "教育邮箱"], ["personal", "个人邮箱"]])}${inputField("地址", `${path}.address`, { type: "email" })}</div>${mediaField("图标", `${path}.icon`)}${advanced(inputField("ID", `${path}.id`))}` }); } });
  const academic = listEditor({ title: "学术链接", path: `${base}.academicLinks`, template: "academicLink", renderItem: (item, index) => { const path = `${base}.academicLinks.${index}`; return itemCard({ listPath: `${base}.academicLinks`, index, title: item.label, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${inputField("名称", `${path}.label`)}${inputField("链接", `${path}.href`, { type: "url" })}</div>${mediaField("图标", `${path}.icon`)}${advanced(`${inputField("ID", `${path}.id`)}${inputField("平台标识", `${path}.platform`)}`)}` }); } });
  const social = listEditor({ title: "社交链接", path: `${base}.socialLinks`, template: "socialLink", renderItem: (item, index) => { const path = `${base}.socialLinks.${index}`; return itemCard({ listPath: `${base}.socialLinks`, index, title: item.label, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${inputField("名称", `${path}.label`)}${inputField("链接", `${path}.href`, { type: "url" })}${inputField("账号", `${path}.account`)}${inputField("平台标识", `${path}.platform`)}</div>${mediaField("图标", `${path}.icon`)}${mediaField("二维码（可选）", `${path}.qr`)}${localizedField("二维码替代文本", `${path}.qrAlt`)}${advanced(inputField("ID", `${path}.id`))}` }); } });
  return `${sectionSettings("contact")}${emails}${academic}${social}`;
};

const renderResearch = () => {
  const path = `${sectionPath("research")}.items`;
  return `${sectionSettings("research")}${listEditor({ title: "研究方向", path, template: "research", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `研究方向 ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}${localizedField("标题", `${itemPath}.title`)}${localizedField("简介", `${itemPath}.description`, { textarea: true })}${localizedListField("关键词", `${itemPath}.keywords`)}${mediaField("配图", `${itemPath}.image.src`)}${localizedField("配图替代文本", `${itemPath}.image.alt`)}${advanced(inputField("ID", `${itemPath}.id`))}` }); } })}`;
};

const authorChoices = () => [
  ["", "请选择作者"],
  ...content.authors.map(({ id, name }) => [id, name]),
];

const authorName = (id) =>
  content.authors.find((author) => author.id === id)?.name || id || "未选择作者";

const renderAuthorDirectory = () =>
  listEditor({
    title: "合作作者库",
    path: "authors",
    template: "author",
    min: 1,
    addLabel: "添加作者",
    description: "统一维护作者姓名和个人主页。论文只引用这里的作者，修改一次即可同步到所有论文。",
    renderItem: (item, index, min) =>
      itemCard({
        listPath: "authors",
        index,
        min,
        title: item.name,
        body: `<div class="field-grid">${inputField("姓名", `authors.${index}.name`)}${inputField("主页链接", `authors.${index}.href`, { type: "url" })}</div>${advanced(inputField("ID", `authors.${index}.id`, { hint: "被论文引用的稳定标识，不建议修改" }))}`,
      }),
  });

const renderPublicationAuthors = (path) =>
  listEditor({
    title: "作者顺序",
    path,
    template: "publicationAuthor",
    min: 1,
    addLabel: "添加作者",
    description: "从合作作者库选择作者；姓名和主页请到“合作作者库”统一修改。",
    renderItem: (item, index, min) => {
      const itemPath = `${path}.${index}`;
      return itemCard({
        listPath: path,
        index,
        min,
        title: authorName(item.authorId),
        body: `${selectField("作者", `${itemPath}.authorId`, authorChoices())}${switchField("共同第一作者", `${itemPath}.coFirst`)}`,
      });
    },
  });
const renderLinks = (path) => listEditor({ title: "相关链接", path, template: "link", addLabel: "添加链接", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: item.label, body: `<div class="field-grid">${inputField("名称", `${itemPath}.label`)}${inputField("链接", `${itemPath}.href`, { type: "url" })}</div>${advanced(inputField("ID", `${itemPath}.id`))}` }); } });

const renderPublications = () => {
  const path = `${sectionPath("publications")}.items`;
  return `${sectionSettings("publications")}${listEditor({ title: "论文列表", path, template: "publication", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `论文 ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}<div class="field-grid">${inputField("年份", `${itemPath}.year`)}${inputField("标题链接", `${itemPath}.titleUrl`, { type: "url" })}</div>${localizedField("标题", `${itemPath}.title`)}${localizedField("发表场所", `${itemPath}.venue`)}${localizedField("说明", `${itemPath}.note`)}<div class="sublist">${renderPublicationAuthors(`${itemPath}.authors`)}</div><div class="sublist">${renderLinks(`${itemPath}.links`)}</div><div class="sublist"><h2 class="panel-title">预览媒体</h2>${teaserEditor(`${itemPath}.teaser`)}</div>${advanced(inputField("ID", `${itemPath}.id`))}` }); } })}`;
};

const renderEducation = () => {
  const path = `${sectionPath("education")}.items`;
  return `${sectionSettings("education")}${listEditor({ title: "教育经历", path, template: "education", renderItem: (item, index) => { const itemPath = `${path}.${index}`; const highlights = listEditor({ title: "经历亮点", path: `${itemPath}.highlights`, template: "highlight", renderItem: (highlight, highlightIndex) => { const highlightPath = `${itemPath}.highlights.${highlightIndex}`; return itemCard({ listPath: `${itemPath}.highlights`, index: highlightIndex, title: itemTitle(highlight.text, `亮点 ${highlightIndex + 1}`), body: `${localizedField("内容", `${highlightPath}.text`)}${inputField("链接", `${highlightPath}.href`, { type: "url" })}${advanced(inputField("ID", `${highlightPath}.id`))}` }); } }); return itemCard({ listPath: path, index, title: itemTitle(item, `教育经历 ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}<div class="field-grid">${inputField("开始年月", `${itemPath}.startDate`, { placeholder: "YYYY-MM" })}${inputField("结束年月", `${itemPath}.endDate`, { placeholder: "YYYY-MM" })}</div>${localizedField("学校", `${itemPath}.institution`)}${localizedField("学位", `${itemPath}.degree`)}${localizedField("专业或说明", `${itemPath}.detail`)}${inputField("学校链接", `${itemPath}.institutionUrl`, { type: "url" })}${mediaField("学校标志", `${itemPath}.logo`)}${localizedField("标志替代文本", `${itemPath}.logoAlt`)}<div class="sublist">${highlights}</div>${advanced(inputField("ID", `${itemPath}.id`))}` }); } })}`;
};

const renderProjects = () => {
  const path = `${sectionPath("projects")}.items`;
  return `${sectionSettings("projects")}${listEditor({ title: "项目列表", path, template: "project", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `项目 ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}${localizedField("标题", `${itemPath}.title`)}${inputField("标题链接", `${itemPath}.titleUrl`, { type: "url" })}${localizedField("简介", `${itemPath}.description`, { textarea: true })}<div class="sublist">${renderLinks(`${itemPath}.links`)}</div><div class="sublist"><h2 class="panel-title">预览媒体</h2>${teaserEditor(`${itemPath}.teaser`)}</div>${advanced(inputField("ID", `${itemPath}.id`))}` }); } })}`;
};

const syncResourceSection = () => {
  const resourceSection = content.sections.find((section) => section.id === "resources");
  resourceSection.items = content.resourcePage.views.map(({ id, enabled, title }) => ({
    id,
    enabled,
    title: structuredClone(title),
  }));
};

const updateAuthorReferences = (from, to) => {
  if (!from || from === to) return;
  const publications = content.sections.find((section) => section.id === "publications");
  publications?.items?.forEach((item) => {
    item.authors?.forEach((author) => {
      if (author.authorId === from) author.authorId = to;
    });
  });
};

const authorReferences = (id) => {
  const publications = content.sections.find((section) => section.id === "publications");
  return publications?.items
    ?.filter((item) => item.authors?.some((author) => author.authorId === id))
    .map((item) => item.title?.zh || item.title?.en || item.id) || [];
};

const renderResources = () => {
  const path = "resourcePage.views";
  const page = panel("资源页面", `${localizedField("页面标题", "resourcePage.title")}${localizedField("浏览器标题", "resourcePage.metaTitle")}${localizedField("页面描述", "resourcePage.description", { textarea: true })}${localizedField("页面介绍", "resourcePage.introduction", { textarea: true })}`, "资源分类与首页资源卡片由下方统一管理。")
  const views = listEditor({ title: "资源分类", path, template: "resourceView", min: 1, addLabel: "新增分类", renderItem: (view, index, min) => { const itemPath = `${path}.${index}`; const entries = listEditor({ title: "分类条目", path: `${itemPath}.items`, template: "resourceItem", min: 1, addLabel: "新增资源", renderItem: (item, itemIndex, itemMin) => { const entryPath = `${itemPath}.items.${itemIndex}`; return itemCard({ listPath: `${itemPath}.items`, index: itemIndex, min: itemMin, title: itemTitle(item, `资源 ${itemIndex + 1}`), body: `${switchField("显示", `${entryPath}.enabled`)}${localizedField("标题", `${entryPath}.title`)}${localizedField("简介", `${entryPath}.description`, { textarea: true })}${inputField("链接", `${entryPath}.href`, { type: "url" })}${advanced(inputField("ID", `${entryPath}.id`))}` }); } }); return itemCard({ listPath: path, index, min, title: itemTitle(view, `分类 ${index + 1}`), body: `${switchField("显示分类", `${itemPath}.enabled`)}${localizedField("分类标题", `${itemPath}.title`)}${localizedField("分类简介", `${itemPath}.description`, { textarea: true })}${advanced(inputField("ID", `${itemPath}.id`))}<div class="sublist">${entries}</div>` }); } });
  return `${sectionSettings("resources")}${page}${views}`;
};

const renderers = { basics: renderBasics, contact: renderContact, research: renderResearch, publications: renderPublications, authors: renderAuthorDirectory, education: renderEducation, projects: renderProjects, resources: renderResources };

const render = () => {
  const currentLabel = navigation.find(([id]) => id === activeView)[1];
  app.innerHTML = `<div class="admin-shell"><aside class="admin-sidebar"><p class="admin-brand">本地内容管理</p><nav class="admin-nav" aria-label="内容分区">${navigation.map(([id, label]) => `<button class="nav-button" type="button" data-view="${id}"${id === activeView ? ' aria-current="page"' : ""}>${escapeHtml(label)}</button>`).join("")}</nav></aside><main class="admin-workspace"><header class="admin-toolbar"><span class="save-state" data-save-state data-dirty="${dirty}">${escapeHtml(saveMessage)}</span><button class="button" type="button" data-action="preview">预览</button><button class="button button--primary" type="button" data-action="save"${saving || !dirty ? " disabled" : ""}>保存</button></header><div class="editor"><div class="editor-heading"><h1>${escapeHtml(currentLabel)}</h1><p>修改会先保留在当前页面，点击保存后才写入本地文件。</p></div>${validationErrors.length ? `<div class="validation-box" role="alert"><strong>无法保存，请检查：</strong><ul>${validationErrors.map((error) => `<li>${validationItem(error)}</li>`).join("")}</ul></div>` : ""}${renderers[activeView]()}</div></main></div>`;
};

const hasMarker = (value, marker) => {
  if (value === marker) return true;
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some((item) => hasMarker(item, marker));
};

const replaceMarker = (value, marker, replacement) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item === marker) value[index] = replacement;
      else if (item && typeof item === "object") replaceMarker(item, marker, replacement);
    });
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    if (item === marker) value[key] = replacement;
    else if (item && typeof item === "object") replaceMarker(item, marker, replacement);
  }
};

const save = async () => {
  if (saving || !dirty) return;
  saving = true;
  validationErrors = [];
  updateToolbar();
  try {
    for (const [marker, upload] of pendingUploads) {
      if (!hasMarker(content, marker)) {
        URL.revokeObjectURL(upload.preview);
        pendingUploads.delete(marker);
        continue;
      }
      const response = await fetch(`/__admin/assets?name=${encodeURIComponent(upload.name)}`, {
        method: "POST",
        headers: { "Content-Type": "image/webp" },
        body: upload.blob,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "图片上传失败");
      replaceMarker(content, marker, result.path);
      URL.revokeObjectURL(upload.preview);
      pendingUploads.delete(marker);
    }
    syncResourceSection();
    const response = await fetch("/__admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const result = await response.json();
    if (!response.ok) {
      validationErrors = result.errors || [result.error || "保存失败"];
      throw new Error(result.error || "保存失败");
    }
    dirty = false;
    saveMessage = "已保存";
  } catch (error) {
    saveMessage = error.message;
    if (!validationErrors.length) validationErrors = [error.message];
  } finally {
    saving = false;
    render();
  }
};

const compressImage = async (file, path) => {
  if (!acceptedImages.has(file.type)) throw new Error("仅支持 JPEG、PNG 和 WebP 图片");
  if (file.size > maxImageSize) throw new Error("原图不能超过 25MB");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (!blob) throw new Error("当前浏览器无法生成 WebP 图片");
  const current = valueAt(path);
  const previousUpload = pendingUploads.get(current);
  const previous = previousUpload?.previous ?? current;
  if (previousUpload) {
    URL.revokeObjectURL(previousUpload.preview);
    pendingUploads.delete(current);
  }
  const marker = `__pending__:${crypto.randomUUID()}`;
  pendingUploads.set(marker, {
    blob,
    height,
    name: file.name,
    originalHeight,
    originalSize: file.size,
    originalWidth,
    preview: URL.createObjectURL(blob),
    previous,
    width,
  });
  setAt(path, marker);
  validationErrors = [];
  markDirty("图片已压缩，等待保存");
  render();
};

const moveItem = (path, from, to) => {
  const items = valueAt(path);
  if (to < 0 || to >= items.length || from === to) return;
  items.splice(to, 0, items.splice(from, 1)[0]);
  if (path === "resourcePage.views") syncResourceSection();
  markDirty();
  render();
};

const matchingCard = (target, path) => {
  let card = target.closest(".item-card[data-list-path]");
  while (card && card.dataset.listPath !== path) {
    card = card.parentElement?.closest(".item-card[data-list-path]");
  }
  return card;
};

app.addEventListener("input", (event) => {
  const control = event.target.closest("[data-path]");
  if (!control) return;
  const previousValue = valueAt(control.dataset.path);
  const value = control.type === "checkbox"
    ? control.checked
    : control.dataset.valueKind === "list"
      ? control.value.split("\n").map((item) => item.trim()).filter(Boolean)
      : control.value;
  setAt(control.dataset.path, value);
  if (/^authors\.\d+\.id$/.test(control.dataset.path)) {
    updateAuthorReferences(previousValue, value);
  }
  if (control.dataset.path.startsWith("resourcePage.views.")) syncResourceSection();
  validationErrors = [];
  markDirty();
});

app.addEventListener("change", (event) => {
  const fileInput = event.target.closest("[data-file-path]");
  if (!fileInput?.files?.[0]) return;
  compressImage(fileInput.files[0], fileInput.dataset.filePath).catch((error) => {
    validationErrors = [error.message];
    render();
  });
});

app.addEventListener("click", (event) => {
  const view = event.target.closest("[data-view]");
  if (view) {
    activeView = view.dataset.view;
    validationErrors = [];
    render();
    return;
  }
  const dropZone = event.target.closest("[data-media-path]");
  if (dropZone && !event.target.closest("input")) {
    dropZone.querySelector("input[type='file']").click();
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "save") {
    save();
    return;
  }
  if (action === "preview") {
    if (dirty && !confirm("预览只显示最后一次保存的内容，仍要打开吗？")) return;
    window.open("/", "_blank", "noopener");
    return;
  }
  if (action === "locate-error") {
    activeView = viewForPath(button.dataset.errorPath);
    const path = button.dataset.errorPath;
    render();
    requestAnimationFrame(() => {
      const control = [...app.querySelectorAll("[data-path]")].find(
        (node) => node.dataset.path === path || node.dataset.path.startsWith(`${path}.`),
      );
      control?.closest("details")?.setAttribute("open", "");
      control?.focus();
      control?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
    return;
  }
  if (action === "cancel-upload") {
    const upload = pendingUploads.get(button.dataset.marker);
    replaceMarker(content, button.dataset.marker, upload.previous);
    URL.revokeObjectURL(upload.preview);
    pendingUploads.delete(button.dataset.marker);
    markDirty();
    render();
    return;
  }
  if (action === "add-motion") {
    setAt(button.dataset.targetPath, { type: "image", src: valueAt(button.dataset.posterPath) });
    markDirty();
    render();
    return;
  }
  if (action === "remove-motion") {
    const parts = pathParts(button.dataset.targetPath);
    const last = parts.pop();
    const parent = parts.reduce((value, part) => value[part], content);
    delete parent[last];
    markDirty();
    render();
    return;
  }
  const listPath = button.dataset.listPath;
  const items = valueAt(listPath);
  const index = Number(button.dataset.index);
  if (action === "add") {
    items.push(templates[button.dataset.template]());
    if (listPath === "resourcePage.views") syncResourceSection();
    markDirty();
    render();
    return;
  }
  if (action === "duplicate") {
    const copy = structuredClone(items[index]);
    if (copy.id) copy.id = newId(copy.id.split("-")[0] || "item");
    items.splice(index + 1, 0, copy);
    if (listPath === "resourcePage.views") syncResourceSection();
    markDirty();
    render();
    return;
  }
  if (action === "delete") {
    if (items.length <= Number(button.dataset.min || 0)) {
      validationErrors = [`此列表至少需要保留 ${button.dataset.min} 项`];
      render();
      return;
    }
    if (listPath === "authors") {
      const references = authorReferences(items[index].id);
      if (references.length) {
        validationErrors = [`无法删除仍被论文引用的作者：${references.join("、")}`];
        render();
        return;
      }
    }
    if (!confirm("确定删除这一项吗？相关图片文件不会被删除。")) return;
    items.splice(index, 1);
    if (listPath === "resourcePage.views") syncResourceSection();
    markDirty();
    render();
    return;
  }
  if (action === "move-up") moveItem(listPath, index, index - 1);
  if (action === "move-down") moveItem(listPath, index, index + 1);
});

app.addEventListener("keydown", (event) => {
  const zone = event.target.closest("[data-media-path]");
  if (zone && ["Enter", " "].includes(event.key)) {
    event.preventDefault();
    zone.querySelector("input[type='file']").click();
  }
});

app.addEventListener("dragstart", (event) => {
  const handle = event.target.closest("[data-drag-handle]");
  if (!handle) return;
  draggedItem = { path: handle.dataset.listPath, index: Number(handle.dataset.index) };
  handle.closest(".item-card").setAttribute("aria-grabbed", "true");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", `${draggedItem.path}:${draggedItem.index}`);
});

app.addEventListener("dragover", (event) => {
  const zone = event.target.closest("[data-media-path]");
  if (zone && [...event.dataTransfer.types].includes("Files")) {
    event.preventDefault();
    zone.dataset.over = "true";
    return;
  }
  const card = draggedItem ? matchingCard(event.target, draggedItem.path) : undefined;
  if (draggedItem && card?.dataset.listPath === draggedItem.path) {
    event.preventDefault();
    card.dataset.dropTarget = "true";
  }
});

app.addEventListener("dragleave", (event) => {
  const target = event.target.closest("[data-over='true'], [data-drop-target='true']");
  if (target && !target.contains(event.relatedTarget)) {
    delete target.dataset.over;
    delete target.dataset.dropTarget;
  }
});

app.addEventListener("drop", (event) => {
  const zone = event.target.closest("[data-media-path]");
  if (zone && event.dataTransfer.files[0]) {
    event.preventDefault();
    delete zone.dataset.over;
    compressImage(event.dataTransfer.files[0], zone.dataset.mediaPath).catch((error) => {
      validationErrors = [error.message];
      render();
    });
    return;
  }
  const card = draggedItem ? matchingCard(event.target, draggedItem.path) : undefined;
  if (draggedItem && card?.dataset.listPath === draggedItem.path) {
    event.preventDefault();
    const targetIndex = Number(card.dataset.index);
    moveItem(draggedItem.path, draggedItem.index, targetIndex);
  }
});

app.addEventListener("dragend", () => {
  draggedItem = undefined;
  app.querySelectorAll("[aria-grabbed], [data-drop-target]").forEach((node) => {
    node.removeAttribute("aria-grabbed");
    delete node.dataset.dropTarget;
  });
});

window.addEventListener("beforeunload", (event) => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = "";
});

fetch("/__admin/content")
  .then(async (response) => {
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "无法读取内容");
    content = result.content;
    render();
  })
  .catch((error) => {
    app.innerHTML = `<p class="fatal-message">${escapeHtml(error.message)}<br />请通过 <code>npm run dev</code> 启动并访问本地地址。</p>`;
  });
