import {
  formatAdminValidationError,
  formatServerError,
  getLanguage,
  setLanguage,
  t,
} from "./i18n.js";
import { escapeHtml } from "../src/html.js";
import { publicationPageSlug, publicationPaths } from "../src/publication-pages.js";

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
let revision;
let savedContent;
let activeView = "basics";
let dirty = false;
let saving = false;
let saveMessage = "所有更改均已保存";
let validationErrors = [];
let draggedItem;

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
  const state = app.querySelector("[data-save-state]");
  const save = app.querySelector("[data-action='save']");
  if (state) {
    const message = toolbarMessage();
    if (state.textContent !== message) state.textContent = message;
    state.dataset.dirty = String(dirty);
  }
  if (save) save.disabled = saving || !dirty || processingImage();
  app.querySelectorAll("[data-action='preview']").forEach((button) => {
    if (button.disabled !== saving) button.disabled = saving;
  });
};

const field = (label, control, hint = "") => `<label class="field">
  <span class="field-label">${escapeHtml(t(label))}</span>
  ${control}
  ${hint ? `<span class="field-hint">${escapeHtml(t(hint))}</span>` : ""}
</label>`;

const inputField = (label, path, options = {}) => {
  const type = options.type === "url" ? 'type="text" inputmode="url"' : `type="${options.type || "text"}"`;
  const control = `<input class="input" ${type} data-path="${escapeHtml(path)}"
    value="${escapeHtml(valueAt(path) ?? "")}" placeholder="${escapeHtml(t(options.placeholder || ""))}" />`;
  return field(label, control, options.hint);
};

const textField = (label, path, options = {}) => {
  const value = valueAt(path) ?? "";
  const supportsMarkdown = /^(?:profile\.introduction|sections\.\d+\.items\.\d+\.description|resourcePage\.(?:introduction|views\.\d+\.(?:description|items\.\d+\.description)))$/.test(path);
  const hint = options.hint || (supportsMarkdown ? "markdownInlineHint" : "");
  const control = `<textarea class="textarea" rows="${options.rows || 3}" data-path="${escapeHtml(path)}"
    ${options.list ? 'data-value-kind="list"' : ""}>${escapeHtml(options.list ? value.join("\n") : value)}</textarea>`;
  return field(label, control, hint);
};

const switchField = (label, path) =>
  `<label class="switch-field"><input type="checkbox" data-path="${escapeHtml(path)}"${valueAt(path) ? " checked" : ""} /><span>${escapeHtml(t(label))}</span></label>`;

const selectField = (label, path, choices) => {
  const value = valueAt(path);
  const options = choices.map(([choice, text]) =>
    `<option value="${escapeHtml(choice)}"${choice === value ? " selected" : ""}>${escapeHtml(t(text))}</option>`,
  );
  return field(label, `<select class="select" data-path="${escapeHtml(path)}">${options.join("")}</select>`);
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

// A duplicate can be resolved by editing or deleting the other selection.
const stillDuplicate = (error) => {
  if (error.code !== "projectFigureDuplicate") return true;
  const publication = valueAt(errorPath(error).split(".projectPage.")[0]);
  const gallery = publication?.projectPage;
  if (!gallery) return false;
  return [gallery.hero, gallery.method, ...gallery.results]
    .filter(({ figure }) => figure === error.params.value).length > 1;
};

const clearFieldErrors = (path) => {
  const bodyChanged = path.endsWith(".bodyMarkdownPath");
  const remaining = validationErrors.filter((error) => {
    const field = errorPath(error);
    if (bodyChanged && error.code === "projectFigureMissing" &&
        field.startsWith(path.replace(/bodyMarkdownPath$/, "projectPage."))) return false;
    return field !== path && !field.startsWith(`${path}.`) && stillDuplicate(error);
  });
  if (remaining.length === validationErrors.length) return false;
  validationErrors = remaining;
  return true;
};

const keepValidationError = ({ code }) => code !== "minItems" && code !== "authorInUse";

const explainBlockedDelete = (code, params) => {
  validationErrors = validationErrors.filter(keepValidationError);
  validationErrors.push({ code, params });
  refreshFeedback();
};

// Keep field diagnostics attached to the original records when their indices change.
const editList = (path, edit) => {
  const items = valueAt(path);
  const before = items.slice();
  edit(items);
  if (path === "resourcePage.views") syncResourceSection();
  validationErrors = validationErrors.filter(keepValidationError).flatMap((error) => {
    const field = errorPath(error);
    if (field === path) return [];
    if (!field.startsWith(`${path}.`)) return [error];
    const [index, ...suffix] = field.slice(path.length + 1).split(".");
    const next = items.indexOf(before[index]);
    if (next < 0) return [];
    const updated = [path, next, ...suffix].join(".").replaceAll(/\.(\d+)(?=\.|$)/g, "[$1]");
    return [{ ...error, field: updated }];
  }).filter(stillDuplicate);
  markDirty();
  render();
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
  const path = value?.replace(/^\.\//, "");
  if (!path || path.startsWith("/") || path.includes("\\") || path.split("/").includes("..")) return "";
  return `/${path}`;
};

const previewImageMarkup = (value) => {
  const preview = imagePreview(value);
  return preview ? `<img src="${escapeHtml(preview)}" alt="" loading="lazy" decoding="async" />` : escapeHtml(t("暂无图片"));
};

const mediaField = (label, path) => {
  const value = valueAt(path) ?? "";
  const pending = pendingUploads.get(value);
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
    <div class="media-preview">${previewImageMarkup(value)}</div>
    <div>
      ${field(label, control)}
      <div class="drop-zone" tabindex="0" role="button" data-media-path="${escapeHtml(path)}">
        <strong>${t("选择图片")}</strong><span>${t("也可拖拽图片到这里")}</span>
        <span class="media-meta">${escapeHtml(t(meta))}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" data-file-path="${escapeHtml(path)}" hidden />
      </div>${cancel}
    </div>
  </div>`;
};

const panel = (title, body, description = "") =>
  `<section class="panel"><h2 class="panel-title">${escapeHtml(t(title))}</h2>${description ? `<p class="panel-description">${escapeHtml(t(description))}</p>` : ""}${body}</section>`;

const itemTitle = (item) =>
  item.title || item.institution || item.name || item.label || item.address || item.text;

const itemCard = ({ listPath, index, title, body, min = 0, duplicate = true, removable = true }) => {
  const location = `data-list-path="${escapeHtml(listPath)}" data-index="${index}"`;
  const action = (name, label, icon, attributes = "", className = "") =>
    `<button class="icon-button${className}" type="button" data-action="${name}" ${location} aria-label="${escapeHtml(t(label))}"${attributes}>${icon}</button>`;
  return `<article class="item-card" ${location}>
    <div class="item-toolbar">
      <strong class="item-title">${escapeHtml(title)}</strong>
      ${action("move-up", "上移", "↑", index === 0 ? " disabled" : "")}
      ${action("move-down", "下移", "↓", index === valueAt(listPath).length - 1 ? " disabled" : "")}
      <span class="icon-button drag-handle" draggable="true" data-drag-handle ${location} aria-hidden="true">⋮⋮</span>
      ${duplicate ? action("duplicate", "复制", "⧉") : ""}
      ${removable ? action("delete", "删除", "×", ` data-min="${min}"`, " button--danger") : ""}
    </div>
    <div class="item-body">${body}</div>
  </article>`;
};

const listEditor = ({
  title, path, template, fields, description = "", addLabel = "新增", min = 0,
  duplicate = true, removable = true, label = itemTitle,
}) => {
  const items = valueAt(path);
  const add = template
    ? `<button class="button" type="button" data-action="add" data-list-path="${escapeHtml(path)}"
        data-template="${escapeHtml(template)}">${escapeHtml(t(addLabel))}</button>`
    : "";
  const cards = items.map((item, index) => itemCard({
    listPath: path, index, min, duplicate, removable,
    title: label(item, index) || `${t(title)} ${index + 1}`,
    body: fields(`${path}.${index}`, item),
  }));
  return `<section class="list-editor">
    <div class="list-heading">
      <div>
        <h2>${escapeHtml(t(title))}</h2>
        ${description ? `<p class="panel-description">${escapeHtml(t(description))}</p>` : ""}
      </div>
      ${add}
    </div>
    ${cards.length ? cards.join("") : `<div class="empty-state">${t("暂无条目")}</div>`}
  </section>`;
};

const sectionSettings = (id) => {
  const path = sectionPath(id);
  return panel("栏目设置", `${switchField("显示此栏目", `${path}.enabled`)}${inputField("栏目标题", `${path}.title`)}`);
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
  return `${mediaField("封面图片", `${path}.poster`)}${inputField("图片替代文本", `${path}.alt`)}<div class="sublist"><div class="list-heading"><h2>${t("动态媒体")}</h2>${action}</div>${fields}</div>`;
};

const templates = {
  email: () => ({ id: newId("email"), enabled: true, type: "personal", address: "name@example.com", icon: "icons/gmail.svg" }),
  academicLink: () => ({ id: newId("link"), enabled: true, platform: "website", label: "Website", href: "", icon: "icons/github.svg" }),
  socialLink: () => ({ id: newId("social"), enabled: true, platform: "social", label: "Social", href: "", icon: "icons/x.svg", qr: "", account: "" }),
  research: () => ({ id: newId("research"), enabled: true, title: "New research area", keywords: ["Keyword"], description: "Research area description", image: { src: "content/shared/teaser-placeholder.svg", alt: "Research area illustration" } }),
  publication: () => ({ id: newId("publication"), enabled: true, year: String(new Date().getFullYear()), venueShort: "VENUE", title: "New publication", titleUrl: "", bodyMarkdownPath: "", authors: [{ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }], venue: "Conference or journal", note: "Publication", links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: "Publication preview" } }),
  author: () => ({ id: newId("author"), name: "Author", href: "" }),
  publicationAuthor: () => ({ id: newId("publication-author"), authorId: content.authors?.[0]?.id || "", coFirst: false }),
  projectResult: () => ({ id: newId("result"), title: "", figure: "", caption: "" }),
  link: () => ({ id: newId("link"), label: "Link", href: "" }),
  education: () => ({ id: newId("education"), enabled: true, startDate: "2024-09", endDate: "2025-06", institution: "Institution", degree: "Degree", detail: "College", highlights: [], logo: "content/education/education-logo-1.svg", logoAlt: "Institution logo", institutionUrl: "" }),
  highlight: () => ({ id: newId("highlight"), text: "Highlight", href: "" }),
  project: () => ({ id: newId("project"), enabled: true, title: "New project", titleUrl: "", description: "Project description", links: [], teaser: { poster: "content/shared/teaser-placeholder.svg", alt: "Project preview" } }),
  resourceView: () => ({ id: newId("resource"), enabled: true, title: "New resource category", description: "Category description", items: [{ id: newId("resource-item"), enabled: true, title: "New resource", description: "Resource description", href: "" }] }),
  resourceItem: () => ({ id: newId("resource-item"), enabled: true, title: "New resource", description: "Resource description", href: "" }),
  portrait: () => "",
};

const renderBasics = () => {
  const site = panel("站点信息", `
    ${inputField("页面标题", "site.title")}
    ${textField("页面描述", "site.description")}`, "用于浏览器标题、搜索摘要和社交分享元数据。");
  const profile = panel("个人资料", `
    ${inputField("姓名缩写", "profile.initials")}
    ${inputField("姓名", "profile.name")}
    ${inputField("身份与方向", "profile.role")}
    ${textField("个人简介", "profile.introduction", { rows: 5 })}
    ${inputField("头像替代文本", "profile.portrait.alt")}`);
  const portraits = listEditor({
    title: "头像轮播", path: "profile.portrait.sources", template: "portrait",
    min: 2, duplicate: false, addLabel: "添加头像",
    description: "至少保留两张图片。新增后请立即拖拽上传或填写已有路径。",
    label: (_item, index) => `${t("头像")} ${index + 1}`,
    fields: (path) => mediaField("图片", path),
  });
  const sections = listEditor({
    title: "首页栏目顺序", path: "sections", duplicate: false, removable: false,
    fields: (path) => switchField("显示栏目", `${path}.enabled`) + inputField("栏目标题", `${path}.title`),
  });
  return site + profile + portraits + sections;
};

const urlField = (label, path) => inputField(label, path, { type: "url" });
const linkFields = (path) => `<div class="field-grid">
  ${inputField("名称", `${path}.label`)}
  ${urlField("链接", `${path}.href`)}
</div>`;

const renderContact = () => {
  const base = sectionPath("contact");
  const emails = listEditor({
    title: "邮箱", path: `${base}.emails`, template: "email",
    fields: (path) => `
      ${switchField("显示", `${path}.enabled`)}
      <div class="field-grid">
        ${selectField("类型", `${path}.type`, [["education", "教育邮箱"], ["personal", "个人邮箱"]])}
        ${inputField("地址", `${path}.address`, { type: "email" })}
      </div>
      ${mediaField("图标", `${path}.icon`)}`,
  });
  const academic = listEditor({
    title: "学术链接", path: `${base}.academicLinks`, template: "academicLink",
    fields: (path) => `
      ${switchField("显示", `${path}.enabled`)}
      ${linkFields(path)}
      ${mediaField("图标", `${path}.icon`)}`,
  });
  const social = listEditor({
    title: "社交链接", path: `${base}.socialLinks`, template: "socialLink",
    fields: (path) => `
      ${switchField("显示", `${path}.enabled`)}
      ${linkFields(path)}
      <div class="field-grid">
        ${inputField("账号", `${path}.account`)}
        ${inputField("平台标识", `${path}.platform`)}
      </div>
      ${mediaField("图标", `${path}.icon`)}
      ${mediaField("二维码（可选）", `${path}.qr`)}
      ${inputField("二维码替代文本", `${path}.qrAlt`)}`,
  });
  return sectionSettings("contact") + emails + academic + social;
};

const sectionList = (section, title, template, fields) =>
  sectionSettings(section) + listEditor({
    title, template, path: `${sectionPath(section)}.items`,
    fields: (path, item) => switchField("显示", `${path}.enabled`) + fields(path, item),
  });

const renderResearch = () => sectionList("research", "研究方向", "research", (path) => `
  ${inputField("标题", `${path}.title`)}
  ${textField("简介", `${path}.description`)}
  ${textField("关键词", `${path}.keywords`, { list: true, hint: "每行一项" })}
  ${mediaField("配图", `${path}.image.src`)}
  ${inputField("配图替代文本", `${path}.image.alt`)}`);

const renderAuthorDirectory = () => listEditor({
  title: "合作作者库", path: "authors", template: "author", min: 1, addLabel: "添加作者",
  description: "统一维护作者姓名和个人主页。论文只引用这里的作者，修改一次即可同步到所有论文。",
  fields: (path) => `<div class="field-grid">
    ${inputField("姓名", `${path}.name`)}
    ${urlField("主页链接", `${path}.href`)}
  </div>`,
});

const renderPublicationAuthors = (path) => {
  const choices = [["", "请选择作者"], ...content.authors.map(({ id, name }) => [id, name])];
  return listEditor({
    title: "作者顺序", path, template: "publicationAuthor", min: 1, addLabel: "添加作者",
    description: "从合作作者库选择作者；姓名和主页请到“合作作者库”统一修改。",
    label: ({ authorId }) => content.authors.find(({ id }) => id === authorId)?.name || authorId || t("未选择作者"),
    fields: (path) => selectField("作者", `${path}.authorId`, choices) + switchField("共同第一作者", `${path}.coFirst`),
  });
};

const projectFields = (path) => {
  const results = listEditor({
    title: "精选成果", path: `${path}.results`, template: "projectResult", addLabel: "添加成果",
    fields: (result) => `
      <div class="field-grid">
        ${inputField("标题", `${result}.title`)}
        ${inputField("原文图号", `${result}.figure`)}
      </div>
      ${textField("短图注", `${result}.caption`)}`,
  });
  return `<p class="panel-description">${escapeHtml(t("projectFigureHint"))}</p>
    ${textField("研究概述", `${path}.overview`, { rows: 5 })}
    ${inputField("主视觉图号", `${path}.hero.figure`)}
    ${textField("主视觉图注", `${path}.hero.caption`)}
    ${inputField("方法图号", `${path}.method.figure`)}
    ${textField("方法说明", `${path}.method.caption`, { rows: 4 })}
    ${results}
    <button type="button" class="button button--danger" data-action="remove-gallery"
      data-target-path="${path}">${escapeHtml(t("移除项目导读"))}</button>`;
};

const projectEditor = (item, path) => {
  const open = findControl("[data-project-editor]", { projectEditor: item.id })?.open;
  return `<details class="sublist project-editor" data-project-editor="${escapeHtml(item.id)}"${open ? " open" : ""}>
    <summary class="panel-title">${escapeHtml(t("项目主页"))}</summary>
    ${item.projectPage ? projectFields(path) : `
      <button type="button" class="button" data-action="add-gallery"
        data-target-path="${path}">${escapeHtml(t("添加项目导读"))}</button>`}
  </details>`;
};

const publicationPreviews = (slug, hasPath) => {
  if (!slug) return `<p class="panel-description">${escapeHtml(t("paperProjectHint"))}</p>`;
  const { project, paper } = publicationPaths(slug);
  return `<div class="publication-previews">
    <button class="button" type="button" data-action="preview" data-preview-path="${project}">${escapeHtml(t("预览项目页"))}</button>
    <button class="button" type="button" data-action="preview" data-preview-path="${paper}"
      data-paper-preview${hasPath ? "" : " hidden"}>${escapeHtml(t("预览 HTML 全文"))}</button>
  </div>`;
};

const publicationBodyEditor = (item, path) => {
  const slug = publicationPageSlug(item.titleUrl);
  return `<div class="sublist" data-publication-body>
    <h2 class="panel-title">${escapeHtml(t("论文正文"))}</h2>
    ${inputField("Markdown 文件路径（可选）", `${path}.bodyMarkdownPath`, {
      placeholder: `src/papers/${slug || "paper"}.md`, hint: "paperMarkdownHint",
    })}
    ${publicationPreviews(slug, item.bodyMarkdownPath)}
    ${slug || item.projectPage ? projectEditor(item, `${path}.projectPage`) : ""}
  </div>`;
};

const relatedMaterials = (path) => {
  const links = listEditor({
    title: "相关链接", path: `${path}.links`, template: "link", addLabel: "添加链接", fields: linkFields,
  });
  return `<div class="sublist">${links}</div>
    <div class="sublist">
      <h2 class="panel-title">${t("预览媒体")}</h2>
      ${teaserEditor(`${path}.teaser`)}
    </div>`;
};

const renderPublications = () => sectionList("publications", "论文列表", "publication", (path, item) => `
  <div class="field-grid">
    ${inputField("发表简称", `${path}.venueShort`)}
    ${inputField("年份", `${path}.year`)}
  </div>
  ${urlField("标题链接", `${path}.titleUrl`)}
  ${inputField("标题", `${path}.title`)}
  ${inputField("发表场所", `${path}.venue`)}
  ${inputField("说明", `${path}.note`)}
  ${publicationBodyEditor(item, path)}
  <div class="sublist">${renderPublicationAuthors(`${path}.authors`)}</div>
  ${relatedMaterials(path)}`);

const renderEducation = () => sectionList("education", "教育经历", "education", (path) => {
  const highlights = listEditor({
    title: "经历亮点", path: `${path}.highlights`, template: "highlight",
    fields: (path) => inputField("内容", `${path}.text`) + urlField("链接", `${path}.href`),
  });
  return `<div class="field-grid">
      ${inputField("开始年月", `${path}.startDate`, { placeholder: "YYYY-MM" })}
      ${inputField("结束年月", `${path}.endDate`, { placeholder: "YYYY-MM" })}
    </div>
    ${inputField("学校", `${path}.institution`)}
    ${inputField("学位", `${path}.degree`)}
    ${inputField("学院", `${path}.detail`)}
    ${urlField("学校链接", `${path}.institutionUrl`)}
    ${mediaField("学校标志", `${path}.logo`)}
    ${inputField("标志替代文本", `${path}.logoAlt`)}
    <div class="sublist">${highlights}</div>`;
});

const renderProjects = () => sectionList("projects", "项目列表", "project", (path) => `
  ${inputField("标题", `${path}.title`)}
  ${urlField("标题链接", `${path}.titleUrl`)}
  ${textField("简介", `${path}.description`)}
  ${relatedMaterials(path)}`);

const syncResourceSection = () => {
  const resourceSection = content.sections.find((section) => section.id === "resources");
  resourceSection.items = content.resourcePage.views.map(({ id, enabled, title }) => ({
    id,
    enabled,
    title,
  }));
};

const authorReferences = (id) => {
  const publications = content.sections.find((section) => section.id === "publications");
  return publications?.items
    ?.filter((item) => item.authors?.some((author) => author.authorId === id))
    .map((item) => item.title || item.id) || [];
};

const resourceEntries = (path) => listEditor({
  title: "分类条目", path, template: "resourceItem", min: 1, addLabel: "新增资源",
  fields: (path) => `
    ${switchField("显示", `${path}.enabled`)}
    ${inputField("标题", `${path}.title`)}
    ${textField("简介", `${path}.description`)}
    ${urlField("链接", `${path}.href`)}`,
});

const renderResources = () => {
  const page = panel("资源页面", `
    ${inputField("页面标题", "resourcePage.title")}
    ${inputField("浏览器标题", "resourcePage.metaTitle")}
    ${textField("页面描述", "resourcePage.description")}
    ${textField("页面介绍", "resourcePage.introduction")}`, "资源分类与首页资源卡片由下方统一管理。");
  const views = listEditor({
    title: "资源分类", path: "resourcePage.views", template: "resourceView", min: 1, addLabel: "新增分类",
    fields: (path) => `
      ${switchField("显示分类", `${path}.enabled`)}
      ${inputField("分类标题", `${path}.title`)}
      ${textField("分类简介", `${path}.description`)}
      <div class="sublist">${resourceEntries(`${path}.items`)}</div>`,
  });
  return sectionSettings("resources") + page + views;
};

const renderers = {
  basics: renderBasics,
  contact: renderContact,
  research: renderResearch,
  publications: renderPublications,
  authors: renderAuthorDirectory,
  education: renderEducation,
  projects: renderProjects,
  resources: renderResources,
};

const validationMarkup = () => validationErrors.length
  ? `<div class="validation-box" role="alert"><strong>${escapeHtml(t("无法保存，请检查："))}</strong><ul>${validationErrors.map((error) => `<li>${validationItem(error)}</li>`).join("")}</ul></div>`
  : "";

const refreshFeedback = () => {
  updateToolbar();
  const feedback = app.querySelector("[data-validation]");
  if (feedback) feedback.innerHTML = validationMarkup();
};

const findControl = (selector, properties) =>
  [...app.querySelectorAll(selector)].find((node) =>
    Object.entries(properties).every(([key, value]) => node.dataset[key] === String(value)),
  );

const focusCardAction = (listPath, index, action) => {
  const card = findControl(".item-card", { listPath, index });
  const toolbar = card?.querySelector(".item-toolbar");
  const button = action && (toolbar?.querySelector(`[data-action="${action}"]:not(:disabled)`) ||
    toolbar?.querySelector("[data-action]:not(:disabled)"));
  (button || card?.querySelector("[data-path]:not(:disabled), [data-media-path]") ||
    findControl("[data-action='add']", { listPath }) || app.querySelector(".editor-heading h1"))?.focus();
};

const render = () => {
  pruneUploads();
  const currentLabel = t(navigation.find(([id]) => id === activeView)[1]);
  const language = getLanguage();
  app.innerHTML = `<div class="admin-shell">
    <aside class="admin-sidebar">
      <p class="admin-brand">${escapeHtml(t("本地内容管理"))}</p>
      <nav class="admin-nav" aria-label="${escapeHtml(t("内容分区"))}">
        ${navigation.map(([id, label]) => `<button class="nav-button" type="button" data-view="${id}"${id === activeView ? ' aria-current="page"' : ""}>${escapeHtml(t(label))}</button>`).join("")}
      </nav>
    </aside>
    <main class="admin-workspace">
      <header class="admin-toolbar">
        <div class="language-switcher" role="group" aria-label="${escapeHtml(t("language"))}">
          <button class="language-button" type="button" data-admin-language="en" lang="en" aria-pressed="${language === "en"}">${escapeHtml(t("english"))}</button>
          <button class="language-button" type="button" data-admin-language="zh" lang="zh-CN" aria-pressed="${language === "zh"}">${escapeHtml(t("chinese"))}</button>
        </div>
        <span class="save-state" role="status" tabindex="-1" data-save-state data-dirty="${dirty}">${escapeHtml(toolbarMessage())}</span>
        <button class="button" type="button" data-action="preview">${escapeHtml(t("previewSaved"))}</button>
        <button class="button button--primary" type="button" data-action="save">${escapeHtml(t("保存"))}</button>
      </header>
      <div class="editor">
        <div class="editor-heading"><h1 tabindex="-1">${escapeHtml(currentLabel)}</h1><p>${escapeHtml(t("修改会先保留在当前页面，点击保存后才写入本地文件。"))}</p></div>
        <div data-validation>${validationMarkup()}</div>
        ${renderers[activeView]()}
      </div>
    </main>
  </div>`;
  updateToolbar();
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

const readSavedContent = async () => {
  const response = await fetch("/__admin/content");
  const result = await response.json();
  if (!response.ok) throw adminError(result.error || "localAdminRequestFailed");
  return result;
};

const save = async () => {
  if (saving || !dirty || processingImage()) return;
  const saveButton = app.querySelector("[data-action='save']");
  const saveFocused = document.activeElement === saveButton;
  saving = true;
  validationErrors = [];
  syncResourceSection();
  const submittedDraft = JSON.stringify(content);
  const snapshot = JSON.parse(submittedDraft);
  const uploads = [...pendingUploads].filter(([marker]) => hasMarker(snapshot, marker));
  for (const [, upload] of uploads) upload.saving = true;
  refreshFeedback();
  try {
    // Avoid uploading new files for an already stale draft. PUT rechecks on disk.
    if (uploads.some(([, upload]) => !upload.path) && (await readSavedContent()).revision !== revision) {
      throw adminError("contentConflict");
    }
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
      body: JSON.stringify({ content: snapshot, baseRevision: revision }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (JSON.stringify(content) === submittedDraft) validationErrors = result.errors || [];
      throw adminError(result.error || "saveFailed");
    }
    revision = result.revision;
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
    if (saveFocused && [document.body, saveButton].includes(document.activeElement)) {
      const focusTarget = saveButton.disabled ? app.querySelector("[data-save-state]") : saveButton;
      focusTarget?.focus({ preventScroll: true });
    }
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
  clearFieldErrors(path);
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
    const field = valueAt(path) === marker ? path : undefined;
    replaceDraftMarker(marker, upload.previous);
    updateDirtyFromContent();
    if (visible) {
      validationErrors.push({ field, code: typeof error.code === "string" ? error.code : "webpCreate", params: error.params });
    }
  } finally {
    pruneUploads();
    refreshMediaFields(new Set([marker]));
    refreshFeedback();
  }
};

const moveItem = (path, from, to, action) => {
  if (to < 0 || to >= valueAt(path).length || from === to) return;
  editList(path, (items) => items.splice(to, 0, items.splice(from, 1)[0]));
  if (action) focusCardAction(path, to, action);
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
  if (/^resourcePage\.views\.\d+\.(title|enabled)$/.test(control.dataset.path)) syncResourceSection();
  if (control.dataset.path.endsWith(".bodyMarkdownPath")) {
    const preview = control.closest("[data-publication-body]").querySelector("[data-paper-preview]");
    if (preview) preview.hidden = !value;
  }
  if (control.dataset.path.endsWith(".titleUrl")) {
    const editor = control.closest(".item-card")?.querySelector("[data-publication-body]");
    if (editor) {
      const path = control.dataset.path.slice(0, -".titleUrl".length);
      editor.outerHTML = publicationBodyEditor(valueAt(path), path);
      if (saving) updateToolbar();
    }
  }
  if (clearFieldErrors(control.dataset.path)) refreshFeedback();
  markDirty();
});

app.addEventListener("change", (event) => {
  const fileInput = event.target.closest("[data-file-path]");
  if (fileInput?.files?.[0]) {
    selectImage(fileInput.files[0], fileInput.dataset.filePath);
    return;
  }
  const control = event.target.closest("[data-path]");
  const preview = control?.closest("[data-media-label]")?.querySelector(".media-preview");
  if (preview) preview.innerHTML = previewImageMarkup(valueAt(control.dataset.path));
});

app.addEventListener("click", (event) => {
  const languageButton = event.target.closest("[data-admin-language]");
  if (languageButton) {
    const adminLanguage = languageButton.dataset.adminLanguage;
    setLanguage(adminLanguage);
    render();
    findControl("[data-admin-language]", { adminLanguage })?.focus({ preventScroll: true });
    return;
  }
  const view = event.target.closest("[data-view]");
  if (view) {
    activeView = view.dataset.view;
    render();
    findControl("[data-view]", { view: activeView })?.focus();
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
    if (saving || (dirty && !confirm(t("previewConfirm")))) return;
    window.open(button.dataset.previewPath || "/", "_blank", "noopener");
    return;
  }
  if (action === "locate-error") {
    activeView = viewForPath(button.dataset.errorPath);
    const path = button.dataset.errorPath;
    render();
    const controls = [...app.querySelectorAll("[data-path], [data-media-path]")];
    const controlPath = (node) => node.dataset.path || node.dataset.mediaPath;
    const target = controls.find((node) => controlPath(node) === path) ||
      controls.find((node) => controlPath(node).startsWith(`${path}.`)) ||
      controls.find((node) => path.startsWith(`${controlPath(node)}.`)) ||
      app.querySelector(".editor-heading h1");
    target?.closest("details")?.setAttribute("open", "");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
    return;
  }
  if (action === "cancel-upload") {
    const path = button.dataset.targetPath;
    const marker = valueAt(path);
    const upload = pendingUploads.get(marker);
    if (!upload) return;
    setAt(path, upload.previous);
    clearFieldErrors(path);
    pruneUploads();
    updateDirtyFromContent();
    refreshMediaFields(new Set([marker]));
    refreshFeedback();
    return;
  }
  if (action === "add-gallery" || action === "remove-gallery") {
    const path = button.dataset.targetPath;
    const publication = valueAt(path.slice(0, -".projectPage".length));
    if (action === "add-gallery") {
      publication.projectPage = {
        overview: "",
        hero: { figure: "1", caption: "" },
        method: { figure: "2", caption: "" },
        results: [],
      };
    } else {
      if (!confirm(t("removeProjectConfirm"))) return;
      delete publication.projectPage;
      clearFieldErrors(path);
    }
    markDirty();
    render();
    const target = findControl("[data-path]", { path: `${path}.overview` }) ||
      findControl("[data-action='add-gallery']", { targetPath: path }) ||
      findControl("[data-path]", { path: path.replace(/projectPage$/, "titleUrl") });
    target?.focus();
    return;
  }
  if (action === "add-motion") {
    const targetPath = button.dataset.targetPath;
    setAt(targetPath, { type: "image", src: valueAt(button.dataset.posterPath) });
    markDirty();
    render();
    findControl("[data-path]", { path: `${targetPath}.type` })?.focus();
    return;
  }
  if (action === "remove-motion") {
    const targetPath = button.dataset.targetPath;
    const parts = pathParts(targetPath);
    const last = parts.pop();
    const parent = parts.reduce((value, part) => value[part], content);
    delete parent[last];
    clearFieldErrors(targetPath);
    markDirty();
    render();
    findControl("[data-action='add-motion']", { targetPath })?.focus();
    return;
  }
  const listPath = button.dataset.listPath;
  const items = valueAt(listPath);
  const index = Number(button.dataset.index);
  if (action === "add") {
    editList(listPath, (items) => items.push(templates[button.dataset.template]()));
    focusCardAction(listPath, items.length - 1);
    return;
  }
  if (action === "duplicate") {
    const copy = structuredClone(items[index]);
    if (copy.id) copy.id = newId(copy.id.split("-")[0] || "item");
    if (listPath === `${sectionPath("publications")}.items`) {
      const slug = publicationPageSlug(copy.titleUrl);
      delete copy.projectPage;
      if (slug) {
        copy.titleUrl = "";
        delete copy.bodyMarkdownPath;
        for (const link of copy.links) {
          if (link.id === "project" && publicationPageSlug(link.href) === slug) link.href = "";
        }
      }
    }
    editList(listPath, (items) => items.splice(index + 1, 0, copy));
    focusCardAction(listPath, index + 1, "duplicate");
    return;
  }
  if (action === "delete") {
    if (items.length <= Number(button.dataset.min || 0)) {
      explainBlockedDelete("minItems", { count: button.dataset.min });
      return;
    }
    if (listPath === "authors") {
      const references = authorReferences(items[index].id);
      if (references.length) {
        explainBlockedDelete("authorInUse", { references: references.join(getLanguage() === "zh" ? "、" : ", ") });
        return;
      }
    }
    if (!confirm(t("deleteConfirm"))) return;
    editList(listPath, (items) => items.splice(index, 1));
    focusCardAction(listPath, Math.min(index, items.length - 1), "delete");
    return;
  }
  if (action === "move-up") moveItem(listPath, index, index - 1, action);
  if (action === "move-down") moveItem(listPath, index, index + 1, action);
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
  handle.closest(".item-card").dataset.dragging = "true";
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
    draggedItem = undefined;
  }
});

app.addEventListener("dragend", () => {
  draggedItem = undefined;
  app.querySelectorAll("[data-dragging], [data-drop-target]").forEach((node) => {
    delete node.dataset.dragging;
    delete node.dataset.dropTarget;
  });
});

window.addEventListener("beforeunload", (event) => {
  if (!dirty && !saving) return;
  event.preventDefault();
  event.returnValue = "";
});

readSavedContent()
  .then((result) => {
    content = result.content;
    revision = result.revision;
    savedContent = JSON.stringify(content);
    render();
  })
  .catch((error) => {
    app.innerHTML = `<p class="fatal-message">${escapeHtml(formatServerError(error.code || error.message))}${t("fatalSeparator")}</p>`;
  });
