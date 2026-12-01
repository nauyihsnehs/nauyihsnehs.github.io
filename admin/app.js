import {
  formatAdminValidationError,
  formatServerError,
  getLanguage,
  setLanguage,
  t,
} from "./i18n.js";
import { publicationPageSlug } from "../src/publication-pages.js";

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
let savedContent;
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
const adminError = (code, params = {}) => Object.assign(new Error(code), { code, params });

const markDirty = (message = "有未保存的更改") => {
  dirty = true;
  saveMessage = message;
  updateToolbar();
};

const processingImage = () => [...pendingUploads.values()].some((upload) => !upload.blob);
const toolbarMessage = () => {
  if (saving) return t("正在保存…");
  if (processingImage()) return t("imageProcessing");
  return typeof saveMessage === "string" ? t(saveMessage) : t(saveMessage.key, saveMessage.params);
};

const updateToolbar = () => {
  const state = document.querySelector("[data-save-state]");
  const save = document.querySelector("[data-action='save']");
  if (state) {
    state.textContent = toolbarMessage();
    state.dataset.dirty = String(dirty);
  }
  if (save) save.disabled = saving || !dirty || processingImage();
};

const inputField = (label, path, options = {}) => {
  const value = valueAt(path) ?? "";
  return `<label class="field"><span class="field-label">${escapeHtml(t(label))}</span><input class="input" type="${options.type || "text"}" data-path="${escapeHtml(path)}" value="${escapeHtml(value)}" placeholder="${escapeHtml(t(options.placeholder || ""))}" />${options.hint ? `<span class="field-hint">${escapeHtml(t(options.hint))}</span>` : ""}</label>`;
};

const textField = (label, path, options = {}) => {
  const value = valueAt(path) ?? "";
  const supportsMarkdown = /^(?:profile\.introduction|sections\.\d+\.items\.\d+\.description|resourcePage\.(?:introduction|views\.\d+\.(?:description|items\.\d+\.description)))$/.test(path);
  const hint = options.hint || (supportsMarkdown ? "markdownInlineHint" : "");
  return `<label class="field"><span class="field-label">${escapeHtml(t(label))}</span><textarea class="textarea" rows="${options.rows || 3}" data-path="${escapeHtml(path)}"${options.list ? ' data-value-kind="list"' : ""} placeholder="${escapeHtml(t(options.placeholder || ""))}">${escapeHtml(options.list ? value.join("\n") : value)}</textarea>${hint ? `<span class="field-hint">${escapeHtml(t(hint))}</span>` : ""}</label>`;
};

const localizedField = (label, path, options = {}) =>
  options.textarea ? textField(label, path, options) : inputField(label, path, options);

const localizedListField = (label, path) =>
  textField(label, path, { list: true, rows: 3, hint: "One item per line" });

const switchField = (label, path) =>
  `<label class="switch-field"><input type="checkbox" data-path="${escapeHtml(path)}"${valueAt(path) ? " checked" : ""} /><span>${escapeHtml(t(label))}</span></label>`;

const selectField = (label, path, choices) => {
  const value = valueAt(path);
  return `<label class="field"><span class="field-label">${escapeHtml(t(label))}</span><select class="select" data-path="${escapeHtml(path)}">${choices.map(([choice, text]) => `<option value="${escapeHtml(choice)}"${choice === value ? " selected" : ""}>${escapeHtml(t(text))}</option>`).join("")}</select></label>`;
};

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const errorPath = (error) => {
  const raw = typeof error === "string" ? error.split(":")[0] : error.field || "";
  return raw.replaceAll(/\[(\d+)\]/g, ".$1");
};

const viewForPath = (path) => {
  if (path.startsWith("resourcePage")) return "resources";
  if (path.startsWith("authors")) return "authors";
  const match = path.match(/^sections\.(\d+)/);
  return match ? content.sections[Number(match[1])]?.id || "basics" : "basics";
};

const validationItem = (error) => {
  const path = errorPath(error);
  const message = formatAdminValidationError(error);
  const locatable = /^(site|profile|authors|sections|resourcePage)(?:\.|$)/.test(path);
  return locatable
    ? `<button type="button" data-action="locate-error" data-error-path="${escapeHtml(path)}">${escapeHtml(message)}</button>`
    : escapeHtml(message);
};

const imagePreview = (value) => {
  let upload = pendingUploads.get(value);
  while (upload) {
    if (upload.preview) return upload.preview;
    value = upload.previous;
    upload = pendingUploads.get(value);
  }
  return value ? `/${value.replace(/^\.\//, "")}` : "";
};

const mediaField = (label, path) => {
  const value = valueAt(path) ?? "";
  const pending = pendingUploads.get(value);
  const preview = imagePreview(value);
  const meta = pending?.blob
    ? `${pending.originalWidth} × ${pending.originalHeight} → ${pending.width} × ${pending.height} · ${formatBytes(pending.originalSize)} → ${formatBytes(pending.blob.size)}`
    : pending ? "imageProcessing" : "JPEG、PNG、WebP · 最长边 2000px · WebP 82%";
  const control = pending
    ? `<input class="input" value="${escapeHtml(t("待保存："))}${escapeHtml(pending.name)}" disabled />`
    : `<input class="input" data-path="${escapeHtml(path)}" value="${escapeHtml(value)}" placeholder="${escapeHtml(t("相对 public/ 的路径"))}" />`;
  const cancel = pending
    ? `<button class="icon-button button--danger" type="button" data-action="cancel-upload" data-target-path="${escapeHtml(path)}">${t("取消待上传")}</button>`
    : "";
  return `<div class="media-field" data-media-label="${escapeHtml(label)}" data-upload-marker="${pending ? escapeHtml(value) : ""}">
    <div class="media-preview">${preview ? `<img src="${escapeHtml(preview)}" alt="" />` : t("暂无图片")}</div>
    <div>
      <label class="field"><span class="field-label">${escapeHtml(t(label))}</span>${control}</label>
      <div class="drop-zone" tabindex="0" role="button" data-media-path="${escapeHtml(path)}">
        <strong>${t("拖拽图片到这里")}</strong><span>${t("或点击选择文件")}</span>
        <span class="media-meta">${escapeHtml(t(meta))}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" data-file-path="${escapeHtml(path)}" hidden />
      </div>${cancel}
    </div>
  </div>`;
};

const panel = (title, body, description = "") =>
  `<section class="panel"><h2 class="panel-title">${escapeHtml(t(title))}</h2>${description ? `<p class="panel-description">${escapeHtml(t(description))}</p>` : ""}${body}</section>`;

const itemTitle = (item, fallback) =>
  item.title || item.institution || item.name || item.label || item.address || t(fallback);

const itemCard = ({ listPath, index, title, body, min = 0, duplicate = true, removable = true }) =>
  `<article class="item-card" data-list-path="${escapeHtml(listPath)}" data-index="${index}"><div class="item-toolbar"><strong class="item-title">${escapeHtml(title)}</strong><button class="icon-button" type="button" data-action="move-up" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="${t("上移")}"${index === 0 ? " disabled" : ""}>↑</button><button class="icon-button" type="button" data-action="move-down" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="${t("下移")}"${index === valueAt(listPath).length - 1 ? " disabled" : ""}>↓</button><button class="icon-button drag-handle" type="button" draggable="true" data-drag-handle data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="${t("拖拽排序")}">⋮⋮</button>${duplicate ? `<button class="icon-button" type="button" data-action="duplicate" data-list-path="${escapeHtml(listPath)}" data-index="${index}" aria-label="${t("复制")}">⧉</button>` : ""}${removable ? `<button class="icon-button button--danger" type="button" data-action="delete" data-list-path="${escapeHtml(listPath)}" data-index="${index}" data-min="${min}" aria-label="${t("删除")}">×</button>` : ""}</div><div class="item-body">${body}</div></article>`;

const listEditor = ({ title, path, template, renderItem, description = "", min = 0, addLabel = "新增" }) => {
  const items = valueAt(path);
  return `<section class="list-editor"><div class="list-heading"><div><h2>${escapeHtml(t(title))}</h2>${description ? `<p class="panel-description">${escapeHtml(t(description))}</p>` : ""}</div>${template ? `<button class="button" type="button" data-action="add" data-list-path="${escapeHtml(path)}" data-template="${escapeHtml(template)}">${escapeHtml(t(addLabel))}</button>` : ""}</div>${items.length ? items.map((item, index) => renderItem(item, index, min)).join("") : `<div class="empty-state">${t("暂无条目")}</div>`}</section>`;
};

const sectionSettings = (id) => {
  const path = sectionPath(id);
  return panel("栏目设置", `${switchField("显示此栏目", `${path}.enabled`)}${localizedField("栏目标题", `${path}.title`)}`);
};

const motionSourceField = (path) => valueAt(`${path}.type`) === "video"
  ? inputField("媒体路径", `${path}.src`, { hint: "静态图片可拖拽上传；GIF、SVG、MP4、WebM 请填写路径" })
  : mediaField("媒体路径", `${path}.src`);

const teaserEditor = (path) => {
  const motion = valueAt(`${path}.motion`);
  const motionPath = `${path}.motion`;
  const action = motion
    ? `<button class="button button--danger" type="button" data-action="remove-motion" data-target-path="${escapeHtml(motionPath)}">${t("移除")}</button>`
    : `<button class="button" type="button" data-action="add-motion" data-target-path="${escapeHtml(motionPath)}" data-poster-path="${escapeHtml(`${path}.poster`)}">${t("添加")}</button>`;
  const fields = motion ? `${selectField("类型", `${motionPath}.type`, [["image", "图片"], ["video", "视频"]])}<div data-motion-source>${motionSourceField(motionPath)}</div>` : "";
  return `${mediaField("封面图片", `${path}.poster`)}${localizedField("图片替代文本", `${path}.alt`)}<div class="sublist"><div class="list-heading"><h2>${t("动态媒体")}</h2>${action}</div>${fields}</div>`;
};

const templates = {
  email: () => ({ id: newId("email"), enabled: true, type: "personal", address: "name@example.com", icon: "icons/gmail.svg" }),
  academicLink: () => ({ id: newId("link"), enabled: true, platform: "website", label: "Website", href: "", icon: "icons/github.svg" }),
  socialLink: () => ({ id: newId("social"), enabled: true, platform: "social", label: "Social", href: "", icon: "icons/x.svg", qr: "", account: "" }),
  research: () => ({ id: newId("research"), enabled: true, title: "New research area", keywords: ["Keyword"], description: "Research area description", image: { src: "content/shared/teaser-placeholder.svg", alt: "Research area illustration" } }),
  publication: () => ({ id: newId("publication"), enabled: true, year: String(new Date().getFullYear()), venueShort: "VENUE", title: "New publication", titleUrl: "", bodyMarkdownPath: "", authors: [{ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }], venue: "Conference or journal", note: "Publication", links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: "Publication preview" } }),
  author: () => ({ id: newId("author"), name: "Author", href: "" }),
  publicationAuthor: () => ({ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }),
  link: () => ({ id: newId("link"), label: "Link", href: "" }),
  education: () => ({ id: newId("education"), enabled: true, startDate: "2024-09", endDate: "2025-06", institution: "Institution", degree: "Degree", detail: "College", highlights: [], logo: "content/education/education-logo-1.svg", logoAlt: "Institution logo", institutionUrl: "" }),
  highlight: () => ({ id: newId("highlight"), text: "Highlight", href: "" }),
  project: () => ({ id: newId("project"), enabled: true, title: "New project", titleUrl: "", description: "Project description", links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: "Project preview" } }),
  resourceView: () => ({ id: newId("resource"), enabled: true, title: "New resource category", description: "Category description", items: [{ id: newId("resource-item"), enabled: true, title: "New resource", description: "Resource description", href: "" }] }),
  resourceItem: () => ({ id: newId("resource-item"), enabled: true, title: "New resource", description: "Resource description", href: "" }),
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
    renderItem: (_item, index, min) => itemCard({ listPath: portraitsPath, index, min, duplicate: false, title: `${t("头像")} ${index + 1}`, body: mediaField("图片", `${portraitsPath}.${index}`) }),
  });
  const sections = listEditor({
    title: "首页栏目顺序",
    path: "sections",
    renderItem: (section, index) => itemCard({ listPath: "sections", index, title: section.title, duplicate: false, removable: false, body: `${switchField("显示栏目", `sections.${index}.enabled`)}${localizedField("栏目标题", `sections.${index}.title`)}` }),
  });
  return `${panel("站点信息", `${localizedField("页面标题", "site.title")}${localizedField("页面描述", "site.description", { textarea: true })}`, "用于浏览器标题、搜索摘要和社交分享元数据。")}${panel("个人资料", `${inputField("姓名缩写", "profile.initials")}${localizedField("姓名", "profile.name")}${localizedField("身份与方向", "profile.role")}${localizedField("个人简介", "profile.introduction", { textarea: true, rows: 5 })}${localizedField("头像替代文本", "profile.portrait.alt")}`)}${portraitList}${sections}`;
};

const renderContact = () => {
  const base = sectionPath("contact");
  const emails = listEditor({ title: "邮箱", path: `${base}.emails`, template: "email", renderItem: (item, index) => { const path = `${base}.emails.${index}`; return itemCard({ listPath: `${base}.emails`, index, title: item.address, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${selectField("类型", `${path}.type`, [["education", "教育邮箱"], ["personal", "个人邮箱"]])}${inputField("地址", `${path}.address`, { type: "email" })}</div>${mediaField("图标", `${path}.icon`)}` }); } });
  const academic = listEditor({ title: "学术链接", path: `${base}.academicLinks`, template: "academicLink", renderItem: (item, index) => { const path = `${base}.academicLinks.${index}`; return itemCard({ listPath: `${base}.academicLinks`, index, title: item.label, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${inputField("名称", `${path}.label`)}${inputField("链接", `${path}.href`, { type: "url" })}</div>${mediaField("图标", `${path}.icon`)}` }); } });
  const social = listEditor({ title: "社交链接", path: `${base}.socialLinks`, template: "socialLink", renderItem: (item, index) => { const path = `${base}.socialLinks.${index}`; return itemCard({ listPath: `${base}.socialLinks`, index, title: item.label, body: `${switchField("显示", `${path}.enabled`)}<div class="field-grid">${inputField("名称", `${path}.label`)}${inputField("链接", `${path}.href`, { type: "url" })}${inputField("账号", `${path}.account`)}${inputField("平台标识", `${path}.platform`)}</div>${mediaField("图标", `${path}.icon`)}${mediaField("二维码（可选）", `${path}.qr`)}${localizedField("二维码替代文本", `${path}.qrAlt`)}` }); } });
  return `${sectionSettings("contact")}${emails}${academic}${social}`;
};

const renderResearch = () => {
  const path = `${sectionPath("research")}.items`;
  return `${sectionSettings("research")}${listEditor({ title: "研究方向", path, template: "research", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `${t("研究方向")} ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}${localizedField("标题", `${itemPath}.title`)}${localizedField("简介", `${itemPath}.description`, { textarea: true })}${localizedListField("关键词", `${itemPath}.keywords`)}${mediaField("配图", `${itemPath}.image.src`)}${localizedField("配图替代文本", `${itemPath}.image.alt`)}` }); } })}`;
};

const authorChoices = () => [
  ["", "请选择作者"],
  ...content.authors.map(({ id, name }) => [id, name]),
];

const authorName = (id) =>
  content.authors.find((author) => author.id === id)?.name || id || t("未选择作者");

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
        body: `<div class="field-grid">${inputField("姓名", `authors.${index}.name`)}${inputField("主页链接", `authors.${index}.href`, { type: "url" })}</div>`,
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
const renderLinks = (path) => listEditor({ title: "相关链接", path, template: "link", addLabel: "添加链接", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: item.label, body: `<div class="field-grid">${inputField("名称", `${itemPath}.label`)}${inputField("链接", `${itemPath}.href`, { type: "url" })}</div>` }); } });

const publicationBodyEditor = (item, path) => {
  const slug = publicationPageSlug(item.titleUrl);
  return `<div class="sublist" data-publication-body><h2 class="panel-title">${escapeHtml(t("论文正文"))}</h2>${inputField("Markdown 文件路径（可选）", `${path}.bodyMarkdownPath`, { placeholder: `src/papers/${slug || "paper"}.md`, hint: "paperMarkdownHint" })}${slug ? `<button class="button" type="button" data-action="preview" data-preview-path="/papars/${slug}/">${escapeHtml(t("预览项目页"))}</button>` : `<p class="panel-description">${escapeHtml(t("paperProjectHint"))}</p>`}</div>`;
};

const renderPublications = () => {
  const path = `${sectionPath("publications")}.items`;
  return `${sectionSettings("publications")}${listEditor({ title: "论文列表", path, template: "publication", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `${t("论文")} ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}<div class="field-grid">${inputField("发表简称", `${itemPath}.venueShort`)}${inputField("年份", `${itemPath}.year`)}${inputField("标题链接", `${itemPath}.titleUrl`, { type: "url" })}</div>${localizedField("标题", `${itemPath}.title`)}${localizedField("发表场所", `${itemPath}.venue`)}${localizedField("说明", `${itemPath}.note`)}${publicationBodyEditor(item, itemPath)}<div class="sublist">${renderPublicationAuthors(`${itemPath}.authors`)}</div><div class="sublist">${renderLinks(`${itemPath}.links`)}</div><div class="sublist"><h2 class="panel-title">${t("预览媒体")}</h2>${teaserEditor(`${itemPath}.teaser`)}</div>` }); } })}`;
};

const renderEducation = () => {
  const path = `${sectionPath("education")}.items`;
  return `${sectionSettings("education")}${listEditor({ title: "教育经历", path, template: "education", renderItem: (item, index) => { const itemPath = `${path}.${index}`; const highlights = listEditor({ title: "经历亮点", path: `${itemPath}.highlights`, template: "highlight", renderItem: (highlight, highlightIndex) => { const highlightPath = `${itemPath}.highlights.${highlightIndex}`; return itemCard({ listPath: `${itemPath}.highlights`, index: highlightIndex, title: itemTitle(highlight.text, `${t("亮点")} ${highlightIndex + 1}`), body: `${localizedField("内容", `${highlightPath}.text`)}${inputField("链接", `${highlightPath}.href`, { type: "url" })}` }); } }); return itemCard({ listPath: path, index, title: itemTitle(item, `${t("教育经历")} ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}<div class="field-grid">${inputField("开始年月", `${itemPath}.startDate`, { placeholder: "YYYY-MM" })}${inputField("结束年月", `${itemPath}.endDate`, { placeholder: "YYYY-MM" })}</div>${localizedField("学校", `${itemPath}.institution`)}${localizedField("学位", `${itemPath}.degree`)}${localizedField("学院", `${itemPath}.detail`)}${inputField("学校链接", `${itemPath}.institutionUrl`, { type: "url" })}${mediaField("学校标志", `${itemPath}.logo`)}${localizedField("标志替代文本", `${itemPath}.logoAlt`)}<div class="sublist">${highlights}</div>` }); } })}`;
};

const renderProjects = () => {
  const path = `${sectionPath("projects")}.items`;
  return `${sectionSettings("projects")}${listEditor({ title: "项目列表", path, template: "project", renderItem: (item, index) => { const itemPath = `${path}.${index}`; return itemCard({ listPath: path, index, title: itemTitle(item, `${t("项目")} ${index + 1}`), body: `${switchField("显示", `${itemPath}.enabled`)}${localizedField("标题", `${itemPath}.title`)}${inputField("标题链接", `${itemPath}.titleUrl`, { type: "url" })}${localizedField("简介", `${itemPath}.description`, { textarea: true })}<div class="sublist">${renderLinks(`${itemPath}.links`)}</div><div class="sublist"><h2 class="panel-title">${t("预览媒体")}</h2>${teaserEditor(`${itemPath}.teaser`)}</div>` }); } })}`;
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
    .map((item) => item.title || item.id) || [];
};

const renderResources = () => {
  const path = "resourcePage.views";
  const page = panel("资源页面", `${localizedField("页面标题", "resourcePage.title")}${localizedField("浏览器标题", "resourcePage.metaTitle")}${localizedField("页面描述", "resourcePage.description", { textarea: true })}${localizedField("页面介绍", "resourcePage.introduction", { textarea: true })}`, "资源分类与首页资源卡片由下方统一管理。")
  const views = listEditor({ title: "资源分类", path, template: "resourceView", min: 1, addLabel: "新增分类", renderItem: (view, index, min) => { const itemPath = `${path}.${index}`; const entries = listEditor({ title: "分类条目", path: `${itemPath}.items`, template: "resourceItem", min: 1, addLabel: "新增资源", renderItem: (item, itemIndex, itemMin) => { const entryPath = `${itemPath}.items.${itemIndex}`; return itemCard({ listPath: `${itemPath}.items`, index: itemIndex, min: itemMin, title: itemTitle(item, `${t("资源")} ${itemIndex + 1}`), body: `${switchField("显示", `${entryPath}.enabled`)}${localizedField("标题", `${entryPath}.title`)}${localizedField("简介", `${entryPath}.description`, { textarea: true })}${inputField("链接", `${entryPath}.href`, { type: "url" })}` }); } }); return itemCard({ listPath: path, index, min, title: itemTitle(view, `${t("分类")} ${index + 1}`), body: `${switchField("显示分类", `${itemPath}.enabled`)}${localizedField("分类标题", `${itemPath}.title`)}${localizedField("分类简介", `${itemPath}.description`, { textarea: true })}<div class="sublist">${entries}</div>` }); } });
  return `${sectionSettings("resources")}${page}${views}`;
};

const renderers = { basics: renderBasics, contact: renderContact, research: renderResearch, publications: renderPublications, authors: renderAuthorDirectory, education: renderEducation, projects: renderProjects, resources: renderResources };

const validationMarkup = () => validationErrors.length
  ? `<div class="validation-box" role="alert"><strong>${escapeHtml(t("无法保存，请检查："))}</strong><ul>${validationErrors.map((error) => `<li>${validationItem(error)}</li>`).join("")}</ul></div>`
  : "";

const refreshFeedback = () => {
  updateToolbar();
  const feedback = app.querySelector("[data-validation]");
  if (feedback) feedback.innerHTML = validationMarkup();
};

const render = () => {
  pruneUploads();
  const currentLabel = t(navigation.find(([id]) => id === activeView)[1]);
  const language = getLanguage();
  app.innerHTML = `<div class="admin-shell"><aside class="admin-sidebar"><p class="admin-brand">${escapeHtml(t("本地内容管理"))}</p><nav class="admin-nav" aria-label="${escapeHtml(t("内容分区"))}">${navigation.map(([id, label]) => `<button class="nav-button" type="button" data-view="${id}"${id === activeView ? ' aria-current="page"' : ""}>${escapeHtml(t(label))}</button>`).join("")}</nav></aside><main class="admin-workspace"><header class="admin-toolbar"><div class="language-switcher" role="group" aria-label="${escapeHtml(t("language"))}"><span class="language-label">${escapeHtml(t("language"))}</span><button class="language-button" type="button" data-admin-language="en" aria-pressed="${language === "en"}">${escapeHtml(t("english"))}</button><button class="language-button" type="button" data-admin-language="zh" aria-pressed="${language === "zh"}">${escapeHtml(t("chinese"))}</button></div><span class="save-state" data-save-state data-dirty="${dirty}">${escapeHtml(toolbarMessage())}</span><button class="button" type="button" data-action="preview">${escapeHtml(t("预览"))}</button><button class="button button--primary" type="button" data-action="save"${saving || !dirty || processingImage() ? " disabled" : ""}>${escapeHtml(t("保存"))}</button></header><div class="editor"><div class="editor-heading"><h1>${escapeHtml(currentLabel)}</h1><p>${escapeHtml(t("修改会先保留在当前页面，点击保存后才写入本地文件。"))}</p></div><div data-validation>${validationMarkup()}</div>${renderers[activeView]()}</div></main></div>`;
};

const hasMarker = (value, marker) => {
  if (value === marker) return true;
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some((item) => hasMarker(item, marker));
};

const replaceMarker = (value, marker, replacement) => {
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    if (item === marker) value[key] = replacement;
    else if (item && typeof item === "object") replaceMarker(item, marker, replacement);
  }
};

const replaceDraftMarker = (marker, replacement) => {
  replaceMarker(content, marker, replacement);
  for (const upload of pendingUploads.values()) {
    if (upload.previous === marker) upload.previous = replacement;
  }
};

const pruneUploads = () => {
  if (!pendingUploads.size) return;
  const used = new Set();
  const visit = (value) => {
    if (value && typeof value === "object") {
      Object.values(value).forEach(visit);
      return;
    }
    while (pendingUploads.has(value) && !used.has(value)) {
      used.add(value);
      value = pendingUploads.get(value).previous;
    }
  };
  visit(content);
  for (const [marker, upload] of pendingUploads) {
    if (used.has(marker)) continue;
    if (upload.preview) URL.revokeObjectURL(upload.preview);
    pendingUploads.delete(marker);
  }
};

const refreshMediaFields = (markers) => {
  if (!markers.size) return;
  app.querySelectorAll("[data-media-label]").forEach((field) => {
    const path = field.querySelector("[data-media-path]").dataset.mediaPath;
    const value = valueAt(path);
    const shownPreview = field.querySelector(".media-preview img")?.getAttribute("src") || "";
    const changedFallback = pendingUploads.has(value) && imagePreview(value) !== shownPreview;
    if (!markers.has(field.dataset.uploadMarker) && !markers.has(value) && !changedFallback) return;
    const active = document.activeElement;
    const hadFocus = field.contains(active);
    const next = document.createRange().createContextualFragment(mediaField(field.dataset.mediaLabel, path)).firstElementChild;
    field.replaceWith(next);
    if (hadFocus) {
      const cancel = active.matches("[data-action='cancel-upload']") && next.querySelector("[data-action='cancel-upload']");
      (cancel || next.querySelector("[data-media-path]")).focus({ preventScroll: true });
    }
  });
};

const updateDirtyFromContent = () => {
  dirty = JSON.stringify(content) !== savedContent;
  saveMessage = dirty ? "有未保存的更改" : "已保存";
};

const save = async () => {
  if (saving || !dirty || processingImage()) return;
  saving = true;
  validationErrors = [];
  syncResourceSection();
  const submittedDraft = JSON.stringify(content);
  const snapshot = JSON.parse(submittedDraft);
  const uploads = [...pendingUploads].filter(([marker]) => hasMarker(snapshot, marker));
  for (const [, upload] of uploads) upload.saving = true;
  refreshFeedback();
  try {
    for (const [marker, upload] of uploads) {
      if (!upload.path) {
        const response = await fetch(`/__admin/assets?name=${encodeURIComponent(upload.name)}`, {
          method: "POST",
          headers: { "Content-Type": "image/webp" },
          body: upload.blob,
        });
        const result = await response.json();
        if (!response.ok) throw adminError(result.error || "imageUploadFailed");
        upload.path = result.path;
      }
      replaceMarker(snapshot, marker, upload.path);
    }
    const response = await fetch("/__admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: snapshot }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (JSON.stringify(content) === submittedDraft) validationErrors = result.errors || [];
      throw adminError(result.error || "saveFailed");
    }
    for (const [marker, upload] of uploads) replaceDraftMarker(marker, upload.path);
    savedContent = JSON.stringify(snapshot);
    updateDirtyFromContent();
    refreshMediaFields(new Set(uploads.map(([marker]) => marker)));
  } catch (error) {
    saveMessage = { key: error.code || "saveFailed", params: error.params };
    if (!validationErrors.length) {
      validationErrors = [{ code: error.code || "saveFailed", params: error.params }];
    }
  } finally {
    for (const [, upload] of uploads) upload.saving = false;
    saving = false;
    pruneUploads();
    refreshFeedback();
  }
};

const compressImage = async (file) => {
  if (!acceptedImages.has(file.type)) throw adminError("imageType");
  if (file.size > maxImageSize) throw adminError("imageSize");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
  } finally {
    bitmap.close();
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (blob?.type !== "image/webp") throw adminError("webpCreate");
  return { blob, width, height, originalWidth, originalHeight, originalSize: file.size };
};

const selectImage = async (file, path) => {
  const marker = `__pending__:${crypto.randomUUID()}`;
  const upload = { name: file.name, previous: valueAt(path) ?? "" };
  pendingUploads.set(marker, upload);
  setAt(path, marker);
  validationErrors = [];
  markDirty();
  refreshMediaFields(new Set([marker]));
  refreshFeedback();
  try {
    const image = await compressImage(file);
    if (!pendingUploads.has(marker)) return;
    Object.assign(upload, image, { preview: URL.createObjectURL(image.blob) });
    let previous = pendingUploads.get(upload.previous);
    while (previous && !previous.saving) {
      upload.previous = previous.previous;
      previous = pendingUploads.get(upload.previous);
    }
    if (hasMarker(content, marker)) saveMessage = "图片已压缩，等待保存";
  } catch (error) {
    if (!pendingUploads.has(marker)) return;
    const visible = hasMarker(content, marker);
    replaceDraftMarker(marker, upload.previous);
    updateDirtyFromContent();
    if (visible) validationErrors = [{ code: typeof error.code === "string" ? error.code : "webpCreate", params: error.params }];
  } finally {
    pruneUploads();
    refreshMediaFields(new Set([marker]));
    refreshFeedback();
  }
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
  if (pendingUploads.has(previousValue)) pruneUploads();
  if (control.dataset.path.endsWith(".motion.type")) {
    const path = control.dataset.path.slice(0, -".type".length);
    const motion = valueAt(path);
    if (value === "video") {
      while (pendingUploads.has(motion.src)) motion.src = pendingUploads.get(motion.src).previous;
      pruneUploads();
    }
    control.closest(".sublist").querySelector("[data-motion-source]").innerHTML = motionSourceField(path);
  }
  if (/^authors\.\d+\.id$/.test(control.dataset.path)) {
    updateAuthorReferences(previousValue, value);
  }
  if (control.dataset.path.startsWith("resourcePage.views.")) syncResourceSection();
  if (control.dataset.path.endsWith(".titleUrl")) {
    const editor = control.closest(".item-card")?.querySelector("[data-publication-body]");
    if (editor) {
      const path = control.dataset.path.slice(0, -".titleUrl".length);
      editor.outerHTML = publicationBodyEditor(valueAt(path), path);
    }
  }
  if (validationErrors.length) {
    validationErrors = [];
    refreshFeedback();
  }
  markDirty();
});

app.addEventListener("change", (event) => {
  const fileInput = event.target.closest("[data-file-path]");
  if (!fileInput?.files?.[0]) return;
  selectImage(fileInput.files[0], fileInput.dataset.filePath);
});

app.addEventListener("click", (event) => {
  const languageButton = event.target.closest("[data-admin-language]");
  if (languageButton) {
    setLanguage(languageButton.dataset.adminLanguage);
    render();
    return;
  }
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
    if ((dirty || saving) && !confirm(t("previewConfirm"))) return;
    window.open(button.dataset.previewPath || "/", "_blank", "noopener");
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
    const path = button.dataset.targetPath;
    const marker = valueAt(path);
    const upload = pendingUploads.get(marker);
    if (!upload) return;
    setAt(path, upload.previous);
    pruneUploads();
    updateDirtyFromContent();
    refreshMediaFields(new Set([marker]));
    refreshFeedback();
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
    if (listPath === `${sectionPath("publications")}.items`) {
      const slug = publicationPageSlug(copy.titleUrl);
      if (slug) {
        copy.titleUrl = "";
        delete copy.bodyMarkdownPath;
        for (const link of copy.links) {
          if (link.id === "project" && publicationPageSlug(link.href) === slug) link.href = "";
        }
      }
    }
    items.splice(index + 1, 0, copy);
    if (listPath === "resourcePage.views") syncResourceSection();
    markDirty();
    render();
    return;
  }
  if (action === "delete") {
    if (items.length <= Number(button.dataset.min || 0)) {
      validationErrors = [{
        code: "minItems",
        params: { count: button.dataset.min },
      }];
      render();
      return;
    }
    if (listPath === "authors") {
      const references = authorReferences(items[index].id);
      if (references.length) {
        validationErrors = [{
          code: "authorInUse",
          params: { references: references.join(getLanguage() === "zh" ? "、" : ", ") },
        }];
        render();
        return;
      }
    }
    if (!confirm(t("deleteConfirm"))) return;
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
    selectImage(event.dataTransfer.files[0], zone.dataset.mediaPath);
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
  if (!dirty && !saving) return;
  event.preventDefault();
  event.returnValue = "";
});

fetch("/__admin/content")
  .then(async (response) => {
    const result = await response.json();
    if (!response.ok) throw adminError(result.error || "localAdminRequestFailed");
    content = result.content;
    savedContent = JSON.stringify(content);
    render();
  })
  .catch((error) => {
    app.innerHTML = `<p class="fatal-message">${escapeHtml(formatServerError(error.code || error.message))}${t("fatalSeparator")}</p>`;
  });
