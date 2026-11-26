(() => {
  "use strict";

  const STORAGE_KEY = "form-field-studio-v1";
  const DB_NAME = "form-field-assets";
  const DB_VERSION = 1;
  const CATEGORIES = ["All", "UI/UX", "Branding", "Graphic Design", "Motion", "Client Work"];
  const ART_CLASSES = ["art-palette", "art-bloom", "art-kin", "art-sora", "art-form", "art-still"];
  const seedProjects = [
    { id: "olive-stone", title: "Olive & Stone", category: "Branding", description: "A more considered kind of everyday — giving a neighborhood homewares shop a brand that feels as warm as the things it makes.", problem: "The shop had outgrown its inconsistent identity, but a polished rebrand risked losing the familiarity its regulars loved.", process: "Started with conversations in the shop, then explored material-led type and a flexible stamp system. Tested the identity across packaging, signage and the small details of an in-store visit.", tools: "Brand strategy, Art direction · Illustrator, Photoshop", visibility: "Public", art: "art-palette", role: "Brand identity, packaging, art direction", outcome: "A flexible identity system rooted in warm materials and a distinctly local point of view." },
    { id: "bloom-slow", title: "Bloom, slowly", category: "Graphic Design", description: "A gentle nudge to slow down. A botanical skincare identity built on imperfect forms, tactile color and a little room to breathe.", problem: "In a busy, clinical category, the brand needed to feel botanical and effective without adding to the noise.", process: "Looked to pressed flowers and imperfect paper for cues. Iterated on a warmer palette and hand-drawn forms, then carried the system through labels and campaign pieces.", tools: "Identity, Packaging · Illustrator, Photoshop", visibility: "Public", art: "art-bloom", role: "Identity, packaging, campaign", outcome: "A tactile visual world designed to feel at home on a bathroom shelf and in a daily ritual." },
    { id: "kin-wellness", title: "KIN Wellness", category: "UI/UX", description: "Making small daily rituals feel a little more human with a welcoming digital home for a new kind of wellness membership.", problem: "New members struggled to find a routine that felt personal instead of one-size-fits-all.", process: "Mapped the first-week experience, prototyped a gentle preference flow, and tested two onboarding directions before simplifying the path to a first useful recommendation.", tools: "Product design, Prototyping · Figma", visibility: "Public", art: "art-kin", role: "Product design, UX strategy, prototyping", outcome: "A calmer onboarding experience that helps people find a routine that actually fits their life." },
    { id: "sora-studio", title: "Sora Studio", category: "Client Work", description: "A digital refresh for a small architecture practice, balancing precise geometry with the softness of the spaces they create.", problem: "The existing site gave every project equal weight and did little to communicate the studio's quiet, human approach.", process: "Audited the portfolio and built a clear project hierarchy. Tested editorial layouts with oversized imagery, then refined the mobile rhythm around the work itself.", tools: "Art direction, Web design · Figma", visibility: "Public", art: "art-sora", role: "Creative direction, website design", outcome: "A new digital portfolio that gives the practice’s residential work the space it deserves." },
    { id: "form-object", title: "Form / Object", category: "Motion", description: "An exploration of shape, movement and the little moments between. A self-initiated study in making digital materials feel tangible.", problem: "A personal motion study needed a simple constraint to make a collection of abstract forms feel like one idea.", process: "Explored material, weight and rhythm through short loops. Iterated timing and camera movement in After Effects, keeping each transition tactile and unhurried.", tools: "Motion, 3D · After Effects, Blender", visibility: "Draft", art: "art-form", role: "Concept, animation, art direction", outcome: "A short motion study exploring the expressive potential of everyday objects." },
    { id: "still-here", title: "Still / Here", category: "Branding", description: "An identity for an independent print journal about place, memory, and the things we choose to keep.", problem: "The journal needed to feel collectible and contemporary without competing with its intimate, personal stories.", process: "Built an editorial grid that flexes across each issue, then tested restrained typography and a distinct seasonal cover treatment.", tools: "Identity, Editorial · InDesign, Illustrator", visibility: "Unlisted", art: "art-still", role: "Editorial design, identity, art direction", outcome: "A quietly confident editorial system made to let the stories take the lead." }
  ];
  const defaultProfile = {
    name: "Alex Morgan",
    role: "Independent designer",
    bio: "I’m a multidisciplinary designer working at the intersection of thoughtful strategy and beautiful details. I partner with kind people to make brands and digital experiences that feel a little more human.",
    email: "hello@alexmorgan.design",
    location: "Brooklyn, NY",
    linkedin: "linkedin.com/in/alexmorgan",
    instagram: "instagram.com/alexmorgan",
    whatsapp: ""
  };
  let state = { projects: seedProjects, files: [], resumeId: null, profile: defaultProfile, theme: "light" };
  let db;
  let studioCategory = "All";
  let publicCategory = "All";
  let toastTimer;
  const objectUrls = new Map();
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function showError(message) {
    const banner = $("#error-banner");
    banner.textContent = message;
    banner.hidden = false;
  }

  function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("This browser does not support persistent file storage."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("assets")) request.result.createObjectStore("assets", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open local file storage."));
      request.onblocked = () => reject(new Error("Local storage is busy in another tab. Close that tab and reload."));
    });
  }

  function assetRequest(mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("assets", mode);
      const request = action(transaction.objectStore("assets"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not access a stored file."));
      transaction.onabort = () => reject(transaction.error || new Error("The file change could not be saved."));
    });
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      $(".save-status").innerHTML = "<i></i> Changes saved";
    } catch (error) {
      showError("Your changes could not be saved in this browser. Check available storage and try again.");
      console.error("Could not save studio metadata:", error);
    }
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed || !Array.isArray(parsed.projects) || !Array.isArray(parsed.files)) throw new Error("Saved studio data is incomplete.");
      state = { ...state, ...parsed, profile: { ...defaultProfile, ...(parsed.profile || {}) } };
    } catch (error) {
      showError("Saved studio data could not be read. Your original browser data has been left untouched.");
      console.error("Could not load studio metadata:", error);
    }
  }

  function setTheme(theme) {
    state.theme = theme;
    document.body.classList.toggle("dark-mode", theme === "dark");
    $("#theme-toggle").textContent = theme === "dark" ? "☾" : "☼";
    $("#public-theme-toggle").textContent = theme === "dark" ? "☾" : "☼";
    saveState();
  }

  function setView(view) {
    $("#studio").hidden = false;
    $("#public-site").hidden = true;
    $$(".view-panel").forEach(panel => panel.classList.toggle("active", panel.id === `view-${view}`));
    $$(".primary-nav .nav-link").forEach(button => button.classList.toggle("active", button.dataset.viewLink === view));
    const label = { overview: "Overview", projects: "Projects", files: "Files", profile: "Profile" }[view] || "Overview";
    $("#current-section").textContent = label;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setPublicView(updateUrl = true) {
    $("#studio").hidden = true;
    $("#public-site").hidden = false;
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set("view", "portfolio");
      if (publicCategory === "All") url.searchParams.delete("category");
      else url.searchParams.set("category", publicCategory);
      url.searchParams.delete("project");
      history.pushState({}, "", url);
    }
    renderPublicProjects();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function projectArt(project) {
    return project.coverUrl
      ? `<span class="project-cover-art"><img src="${escapeHtml(project.coverUrl)}" alt=""></span>`
      : `<span class="project-cover-art ${escapeHtml(project.art || ART_CLASSES[0])}"></span>`;
  }

  function filteredProjects(category, query, publicOnly = false) {
    const normalized = query.trim().toLowerCase();
    return state.projects.filter(project => {
      if (publicOnly && project.visibility !== "Public") return false;
      if (!publicOnly && project.visibility === "Draft" && category !== "All") { /* visible to studio */ }
      const matchCategory = category === "All" || project.category === category;
      const matchQuery = !normalized || `${project.title} ${project.category} ${project.description} ${project.tools}`.toLowerCase().includes(normalized);
      return matchCategory && matchQuery;
    });
  }

  function cardMarkup(project, index, mode) {
    const publicMode = mode === "public";
    const visibilityClass = project.visibility === "Public" ? "public-pill" : project.visibility === "Unlisted" ? "unlisted-pill" : "";
    return `<article class="project-card" data-project-id="${escapeHtml(project.id)}">
      <button class="project-cover" type="button" aria-label="Open ${escapeHtml(project.title)}">${projectArt(project)}<span class="cover-index">${String(index + 1).padStart(2, "0")}</span><span class="cover-open">↗</span></button>
      <div class="project-card-info"><div><h3>${escapeHtml(project.title)}</h3><p class="project-meta">${escapeHtml(project.category)} <span>·</span> ${escapeHtml(project.tools.split(/[·,]/)[0].trim())}</p></div>${publicMode ? "" : `<span class="visibility-pill ${visibilityClass}">${escapeHtml(project.visibility)}</span>`}</div>
      ${publicMode ? "" : `<div class="project-card-actions"><button data-action="edit">Edit</button><button data-action="move-up" aria-label="Move up">↑</button><button data-action="move-down" aria-label="Move down">↓</button><button data-action="share">Share ↗</button><button data-action="delete">Delete</button></div>`}
    </article>`;
  }

  function renderProjects() {
    $("#project-count").textContent = String(state.projects.length).padStart(2, "0");
    $("#stat-projects").textContent = String(state.projects.length).padStart(2, "0");
    $("#projects-page-count").textContent = String(state.projects.length).padStart(2, "0");
    $("#overview-count").textContent = String(state.projects.length).padStart(2, "0");
    $("#stat-visible").textContent = `${state.projects.filter(project => project.visibility === "Public").length} published`;
    const overviewProjects = state.projects.filter(project => project.visibility !== "Draft").slice(0, 3);
    $("#overview-project-grid").innerHTML = overviewProjects.map((project, index) => cardMarkup(project, index, "overview")).join("");
    const visible = filteredProjects(studioCategory, $("#studio-search").value);
    $("#studio-project-grid").innerHTML = visible.map((project, index) => cardMarkup(project, index, "studio")).join("");
    $("#projects-empty").hidden = visible.length > 0;
  }

  function renderFilterButtons(container, current, onClass = "active") {
    container.innerHTML = CATEGORIES.map(category => `<button class="filter-chip ${category === current ? onClass : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("");
  }

  function applyCoverUrls() {
    state.projects.forEach(project => {
      if (!project.coverAssetId) return;
      const request = assetRequest("readonly", store => store.get(project.coverAssetId));
      request.then(asset => {
        if (!asset) return;
        if (objectUrls.has(asset.id)) URL.revokeObjectURL(objectUrls.get(asset.id));
        project.coverUrl = URL.createObjectURL(asset.blob);
        objectUrls.set(asset.id, project.coverUrl);
        renderProjects();
        renderPublicProjects();
      }).catch(error => {
        showError("A project cover could not be loaded from browser storage.");
        console.error("Could not load project cover:", error);
      });
    });
  }

  function renderPublicProjects() {
    if (!$("#public-project-grid")) return;
    const matches = filteredProjects(publicCategory, $("#public-search").value, true);
    $("#public-project-grid").innerHTML = matches.map((project, index) => cardMarkup(project, index, "public")).join("");
    $("#public-count").textContent = String(matches.length).padStart(2, "0");
    $("#public-empty").hidden = matches.length > 0;
  }

  function detailMarkup(project) {
    const art = projectArt(project);
    const linked = `${location.origin}${location.pathname}?view=portfolio&project=${encodeURIComponent(project.id)}`;
    return `<div class="detail-cover">${art}</div><div class="detail-copy">
      <p class="eyebrow">${escapeHtml(project.category)} · SELECTED WORK</p><h2>${escapeHtml(project.title)}</h2>
      <p>${escapeHtml(project.description)}</p>
      <div class="detail-meta"><div><span>MY ROLE</span><strong>${escapeHtml(project.role || project.tools)}</strong></div><div><span>TOOLS USED</span><strong>${escapeHtml(project.tools)}</strong></div></div>
      <div class="detail-story"><section><span>THE PROBLEM</span><p>${escapeHtml(project.problem || project.description)}</p></section><section><span>PROCESS & ITERATIONS</span><p>${escapeHtml(project.process || "Research, exploration and refinement shaped the final direction.")}</p></section></div>
      <div class="detail-outcome"><h3>A considered outcome</h3><p>${escapeHtml(project.outcome || project.description)}</p></div>
      <div class="detail-footer"><span class="project-meta">${escapeHtml(project.category)} · ${escapeHtml(project.visibility === "Unlisted" ? "Shared by link" : "Selected project")}</span><button class="button button-outline" data-detail-share="${escapeHtml(linked)}">Copy project link <span>↗</span></button></div>
    </div>`;
  }

  function showProject(projectId) {
    const project = state.projects.find(item => item.id === projectId);
    if (!project || project.visibility === "Draft") {
      if (project?.visibility === "Draft") notify("This project is still a draft.");
      return;
    }
    $("#detail-content").innerHTML = detailMarkup(project);
    $("#detail-dialog").showModal();
  }

  function renderFiles() {
    const query = $("#file-search").value.trim().toLowerCase();
    const files = state.files.filter(file => `${file.name} ${file.kind}`.toLowerCase().includes(query));
    $("#documents-count").textContent = String(state.files.length).padStart(2, "0");
    $("#stat-files").textContent = String(state.files.length + (state.resumeId ? 1 : 0)).padStart(2, "0");
    $("#files-empty").hidden = state.files.length > 0;
    $("#file-list").innerHTML = files.map(file => fileRow(file)).join("");
    $("#delete-resume").hidden = !state.resumeId;
    $("#resume-upload-label").innerHTML = `${state.resumeId ? "Replace" : "Upload"} resume <span>↑</span>`;
    $("#resume-updated").textContent = state.resumeUpdated ? `Last updated ${formatAdded(state.resumeUpdated)}` : "No resume uploaded yet";
    const recent = [...state.files].sort((a, b) => b.added - a.added).slice(0, 3);
    $("#recent-files").innerHTML = recent.length
      ? recent.map(file => `<div class="recent-file"><span class="file-icon ${file.type.startsWith("image/") ? "image" : ""}">${fileExtension(file.name)}</span><div class="recent-file-copy"><strong>${escapeHtml(file.name)}</strong><span>${escapeHtml(file.kind)} · ${friendlySize(file.size)}</span></div><button class="file-open-button" data-file-action="preview" data-file-id="${escapeHtml(file.id)}" aria-label="Preview ${escapeHtml(file.name)}">↗</button></div>`).join("")
      : `<div class="recent-file"><span class="file-icon">PDF</span><div class="recent-file-copy"><strong>Resume · Alex Morgan</strong><span>Your shareable introduction</span></div><button class="file-open-button" data-action="resume-preview" aria-label="Preview resume">↗</button></div>`;
  }

  function fileRow(file) {
    const date = new Date(file.added).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    return `<div class="file-row"><span class="file-name"><span class="file-icon ${file.type.startsWith("image/") ? "image" : ""}">${fileExtension(file.name)}</span><span class="file-name-copy"><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(file.kind)}</small></span></span><span>${escapeHtml(file.kind)}</span><span>${date}</span><span>${friendlySize(file.size)}</span><span class="file-row-actions"><button data-file-action="preview" data-file-id="${escapeHtml(file.id)}" aria-label="Preview ${escapeHtml(file.name)}" title="Preview">↗</button><button data-file-action="download" data-file-id="${escapeHtml(file.id)}" aria-label="Download ${escapeHtml(file.name)}" title="Download">↓</button><button data-file-action="share" data-file-id="${escapeHtml(file.id)}" aria-label="Copy link for ${escapeHtml(file.name)}" title="Copy link">⌁</button><button data-file-action="delete" data-file-id="${escapeHtml(file.id)}" aria-label="Delete ${escapeHtml(file.name)}" title="Delete">×</button></span></div>`;
  }

  function fileExtension(name) {
    const ext = name.split(".").pop().toUpperCase();
    return ext.length > 4 ? "FILE" : ext;
  }

  function friendlySize(size) {
    if (!size) return "0 KB";
    return size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  function openProjectForm(project = null) {
    const form = $("#project-form");
    form.reset();
    form.elements.id.value = project ? project.id : "";
    $("#project-form-title").textContent = project ? "A little edit" : "Make a project";
    $("#project-form-eyebrow").textContent = project ? "TUNE THE DETAILS" : "A NEW ADDITION";
    $("#remove-cover").hidden = !project?.coverAssetId;
    if (project) {
      form.elements.title.value = project.title;
      form.elements.category.value = project.category;
      form.elements.visibility.value = project.visibility;
      form.elements.description.value = project.description;
      form.elements.problem.value = project.problem || "";
      form.elements.process.value = project.process || "";
      form.elements.tools.value = project.tools;
    }
    $("#project-dialog").showModal();
  }

  function updateProfileForm() {
    const form = $("#profile-form");
    Object.entries(state.profile).forEach(([key, value]) => {
      if (form.elements[key]) form.elements[key].value = value;
    });
  }

  function formatAdded(timestamp) {
    return new Date(timestamp).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  }

  async function optimizeImage(file) {
    if (!file.type.startsWith("image/")) return file;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      if (scale === 1 && file.size < 1_500_000) {
        bitmap.close();
        return file;
      }
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Could not prepare an image preview.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const optimized = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Image compression failed.")), "image/jpeg", .86));
      return new File([optimized], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
    } catch (error) {
      console.error("Image optimization failed; keeping the original:", error);
      notify("Image optimization was unavailable; the original image will be kept.");
      return file;
    }
  }

  async function saveUploadedFile(file, kind = null) {
    const optimized = await optimizeImage(file);
    const id = `asset-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
    const asset = { id, blob: optimized, name: optimized.name, type: optimized.type };
    await assetRequest("readwrite", store => store.put(asset));
    const record = {
      id,
      name: optimized.name,
      type: optimized.type || "application/octet-stream",
      size: optimized.size,
      kind: kind || (optimized.type.startsWith("image/") ? "Image" : optimized.type === "application/pdf" ? "PDF" : "Document"),
      added: Date.now()
    };
    return record;
  }

  async function uploadFiles(fileList, kind = null) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    $(".save-status").innerHTML = "<i></i> Saving files…";
    let completed = 0;
    $("#upload-progress").hidden = false;
    $("#upload-progress-bar").style.width = "0%";
    try {
      for (const file of files) {
        $("#upload-progress-label").textContent = `Saving ${completed + 1} of ${files.length}…`;
        const record = await saveUploadedFile(file, kind);
        if (kind === "Resume") {
          const oldResumeId = state.resumeId;
          state.resumeId = record.id;
          state.resumeUpdated = Date.now();
          saveState();
          if (oldResumeId) {
            try {
              await assetRequest("readwrite", store => store.delete(oldResumeId));
            } catch (error) {
              showError("Your new resume is saved, but the previous copy could not be removed from local storage.");
              console.error("Could not remove replaced resume:", error);
            }
          }
        } else {
          state.files.unshift(record);
        }
        completed += 1;
        $("#upload-progress-bar").style.width = `${Math.round(completed / files.length * 100)}%`;
        saveState();
      }
      if (kind === "Resume") notify("Your resume is ready to preview and share.");
      else notify(`${completed} ${completed === 1 ? "file" : "files"} added to your library.`);
    } finally {
      renderFiles();
      $(".save-status").innerHTML = "<i></i> Changes saved";
      setTimeout(() => { $("#upload-progress").hidden = true; }, 900);
    }
  }

  async function deleteFile(file) {
    if (!window.confirm(`Delete “${file.name}” from your studio? This cannot be undone.`)) return;
    await assetRequest("readwrite", store => store.delete(file.id));
    state.files = state.files.filter(item => item.id !== file.id);
    saveState();
    renderFiles();
    notify("File deleted from your library.");
  }

  async function deleteResume() {
    if (!state.resumeId) return;
    if (!window.confirm("Delete your uploaded resume? You can upload another one at any time.")) return;
    await assetRequest("readwrite", store => store.delete(state.resumeId));
    state.resumeId = null;
    state.resumeUpdated = null;
    saveState();
    renderFiles();
    notify("Resume deleted. Your sample preview is still available.");
  }

  async function deleteProject(project) {
    if (!window.confirm(`Delete “${project.title}” and its uploaded cover image? This cannot be undone.`)) return;
    if (project.coverAssetId) await assetRequest("readwrite", store => store.delete(project.coverAssetId));
    if (project.coverUrl) URL.revokeObjectURL(project.coverUrl);
    state.projects = state.projects.filter(item => item.id !== project.id);
    saveState();
    renderProjects();
    renderPublicProjects();
    notify("Project deleted.");
  }

  async function removeProjectCover() {
    const project = state.projects.find(item => item.id === $("#project-form").elements.id.value);
    if (!project?.coverAssetId) return;
    await assetRequest("readwrite", store => store.delete(project.coverAssetId));
    if (project.coverUrl) URL.revokeObjectURL(project.coverUrl);
    delete project.coverAssetId;
    delete project.coverUrl;
    saveState();
    $("#remove-cover").hidden = true;
    renderProjects();
    renderPublicProjects();
    notify("Uploaded cover removed. Your original artwork is back.");
  }

  function whatsappLink() {
    const number = String(state.profile.whatsapp || "").replace(/\D/g, "");
    const message = encodeURIComponent(`Hi ${state.profile.name || "there"}, I’d love to talk about a project.`);
    return `https://wa.me/${number}?text=${message}`;
  }

  function updateContactLinks() {
    const email = `mailto:${encodeURIComponent(state.profile.email || "")}`;
    const name = state.profile.name.trim() || "Designer";
    const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    $("#contact-link").href = email;
    $("#public-contact-link").href = email;
    $("#social-email").href = email;
    $("#contact-whatsapp-link").href = whatsappLink();
    $("#public-whatsapp-link").href = whatsappLink();
    $("#social-whatsapp").href = whatsappLink();
    const linkedin = state.profile.linkedin.trim();
    const instagram = state.profile.instagram.trim();
    $("#social-linkedin").href = linkedin ? (linkedin.startsWith("http") ? linkedin : `https://${linkedin}`) : "#";
    $("#social-instagram").href = instagram ? (instagram.startsWith("http") ? instagram : `https://${instagram}`) : "#";
    $("#public-bio").textContent = state.profile.bio;
    $("#public-hero-eyebrow").textContent = `${state.profile.role} · ${state.profile.location}`.toUpperCase();
    $("#public-hero-bio").textContent = `I’m ${name.split(/\s+/)[0]} — a designer based in ${state.profile.location}, partnering with good people to build thoughtful brands and digital experiences.`;
    $("#footer-name").textContent = name;
    $("#copyright-year").textContent = String(new Date().getFullYear());
    $("#profile-avatar").textContent = initials;
    $("#sidebar-avatar").textContent = initials;
    $(".profile-card h2").textContent = name;
    $(".profile-card > p").textContent = `${state.profile.role} · ${state.profile.location}`;
    $(".sidebar-profile strong").textContent = name;
    $(".sidebar-profile span:not(.online-dot)").textContent = state.profile.role;
    $(".public-wordmark > span:last-child").innerHTML = `${escapeHtml(name)}<span class="public-role">${escapeHtml(state.profile.role)}</span>`;
  }

  async function getAssetBlob(assetId) {
    const asset = await assetRequest("readonly", store => store.get(assetId));
    if (!asset) throw new Error("This file is no longer available in browser storage.");
    return asset.blob;
  }

  async function previewFile(file) {
    const blob = await getAssetBlob(file.id);
    const url = URL.createObjectURL(blob);
    objectUrls.set(`preview-${file.id}`, url);
    if (file.type.startsWith("image/")) {
      $("#preview-content").innerHTML = `<img class="preview-image" src="${url}" alt="${escapeHtml(file.name)}">`;
    } else if (file.type === "application/pdf") {
      $("#preview-content").innerHTML = `<iframe src="${url}" title="Preview ${escapeHtml(file.name)}"></iframe>`;
    } else {
      $("#preview-content").innerHTML = `<div class="empty-state"><span>▤</span><h3>${escapeHtml(file.name)}</h3><p>This file type can be downloaded but not previewed in the browser.</p><button class="button button-dark" data-preview-download="${escapeHtml(file.id)}">Download file ↓</button></div>`;
    }
    $("#preview-dialog").showModal();
  }

  async function downloadFile(file) {
    const blob = await getAssetBlob(file.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function sampleResumeHtml() {
    const profile = state.profile;
    return `<div class="resume-preview-sample"><p class="eyebrow">DESIGNER · BROOKLYN, NY</p><h2>${escapeHtml(profile.name)}</h2><p>${escapeHtml(profile.email)} · ${escapeHtml(profile.location)}</p><h3>ABOUT</h3><p>${escapeHtml(profile.bio)}</p><h3>EXPERIENCE</h3><p><strong>Independent Designer</strong> · 2020 — Present<br>Partnering with ambitious teams to make thoughtful identities and digital experiences.</p><p><strong>Senior Designer, Fieldwork</strong> · 2017 — 2020<br>Led visual design across digital products and brand launches.</p><h3>SELECTED SKILLS</h3><p>Visual identity · Product design · Art direction · Figma · Adobe Creative Suite</p></div>`;
  }

  async function showResumePreview() {
    if (state.resumeId) {
      const resume = { id: state.resumeId, name: "Resume", type: "application/pdf" };
      const asset = await assetRequest("readonly", store => store.get(state.resumeId));
      if (!asset) {
        showError("The saved resume could not be found in browser storage.");
        return;
      }
      await previewFile({ ...resume, type: asset.type || "application/pdf" });
      return;
    }
    $("#preview-content").innerHTML = sampleResumeHtml();
    $("#preview-dialog").showModal();
  }

  async function downloadResume() {
    if (state.resumeId) {
      const asset = await assetRequest("readonly", store => store.get(state.resumeId));
      if (!asset) throw new Error("The saved resume could not be found in browser storage.");
      await downloadFile({ id: state.resumeId, name: asset.name });
      return;
    }
    const html = `<!doctype html><meta charset="utf-8"><title>${escapeHtml(state.profile.name)} — Resume</title><style>body{max-width:680px;margin:50px auto;font:15px/1.7 Arial;color:#333}h1{font-family:Georgia,serif;font-weight:normal}h2{margin-top:30px;font-size:12px;letter-spacing:1px}</style><h1>${escapeHtml(state.profile.name)}</h1><p>${escapeHtml(state.profile.role)} · ${escapeHtml(state.profile.location)} · ${escapeHtml(state.profile.email)}</p><h2>ABOUT</h2><p>${escapeHtml(state.profile.bio)}</p><h2>EXPERIENCE</h2><p>Independent Designer · 2020 — Present<br>Partnering with ambitious teams to make thoughtful identities and digital experiences.</p><p>Senior Designer, Fieldwork · 2017 — 2020<br>Led visual design across digital products and brand launches.</p><h2>SELECTED SKILLS</h2><p>Visual identity · Product design · Art direction · Figma · Adobe Creative Suite</p>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "Alex-Morgan-Resume.html";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  async function shareUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      notify("Link copied. Ready to share.");
    } catch (error) {
      const input = document.createElement("textarea");
      input.value = url;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand("copy");
      input.remove();
      if (copied) notify("Link copied. Ready to share.");
      else showError("Could not copy the link. Copy it from your browser address bar instead.");
    }
  }

  function viewFromLocation() {
    const params = new URLSearchParams(location.search);
    const category = params.get("category");
    const projectId = params.get("project");
    publicCategory = category && CATEGORIES.includes(category) ? category : "All";
    renderFilterButtons($("#public-filters"), publicCategory);
    if (projectId) {
      const project = state.projects.find(item => item.id === projectId);
      if (project && project.visibility !== "Draft") {
        setPublicView(false);
        showProject(projectId);
        return;
      }
    }
    const fileId = params.get("file");
    if (fileId) {
      setView("files");
      const file = state.files.find(item => item.id === fileId);
      if (file) previewFile(file).catch(handleUploadError);
      else showError("This file link is not available in this browser’s local library.");
      return;
    }
    if (params.get("view") === "portfolio" || category) setPublicView(false);
  }

  function bindDropZone(panel, input) {
    ["dragenter", "dragover"].forEach(eventName => panel.addEventListener(eventName, event => {
      event.preventDefault();
      panel.classList.add("drag-over");
    }));
    ["dragleave", "drop"].forEach(eventName => panel.addEventListener(eventName, event => {
      event.preventDefault();
      panel.classList.remove("drag-over");
    }));
    panel.addEventListener("drop", event => uploadFiles(event.dataTransfer.files).catch(handleUploadError));
    panel.addEventListener("click", event => {
      if (event.target.closest("button")) return;
      input.click();
    });
  }

  function handleUploadError(error) {
    showError(`Upload failed: ${error.message || "the file could not be saved."}`);
    console.error("File upload failed:", error);
  }

  function bindEvents() {
    $$(".nav-link[data-view-link], [data-view-link]").forEach(button => button.addEventListener("click", () => setView(button.dataset.viewLink)));
    $("#open-public").addEventListener("click", setPublicView);
    $("#open-public-nav").addEventListener("click", setPublicView);
    $("#back-to-studio").addEventListener("click", () => { history.pushState({}, "", location.pathname); setView("overview"); });
    $("#public-home").addEventListener("click", event => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("#theme-toggle").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $("#public-theme-toggle").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $("#new-project").addEventListener("click", () => openProjectForm());
    $("#new-project-page").addEventListener("click", () => openProjectForm());
    $("#project-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const id = form.elements.id.value || `project-${Date.now().toString(36)}`;
      const existing = state.projects.find(project => project.id === id);
      const project = {
        ...(existing || { art: ART_CLASSES[state.projects.length % ART_CLASSES.length], role: form.elements.tools.value, outcome: form.elements.description.value }),
        id,
        title: form.elements.title.value.trim(),
        category: form.elements.category.value,
        visibility: form.elements.visibility.value,
        description: form.elements.description.value.trim(),
        problem: form.elements.problem.value.trim() || form.elements.description.value.trim(),
        process: form.elements.process.value.trim() || "Research, exploration and refinement shaped the final direction.",
        tools: form.elements.tools.value.trim() || "Art direction · Figma"
      };
      const cover = form.elements.cover.files[0];
      const previousCoverId = existing?.coverAssetId;
      if (cover) {
        try {
          const asset = await saveUploadedFile(cover, "Project image");
          project.coverAssetId = asset.id;
          project.coverUrl = URL.createObjectURL(await getAssetBlob(asset.id));
          objectUrls.set(asset.id, project.coverUrl);
        } catch (error) {
          handleUploadError(error);
          return;
        }
      }
      const index = state.projects.findIndex(item => item.id === id);
      if (index >= 0) state.projects[index] = project;
      else state.projects.unshift(project);
      saveState();
      if (cover && previousCoverId) {
        try {
          await assetRequest("readwrite", store => store.delete(previousCoverId));
        } catch (error) {
          showError("The new cover is saved, but the replaced image could not be removed from local storage.");
          console.error("Could not remove replaced cover:", error);
        }
      }
      renderProjects();
      $("#project-dialog").close();
      notify(existing ? "Project details updated." : "A new project, made.");
    });
    $("#studio-filters").addEventListener("click", event => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      studioCategory = button.dataset.category;
      renderFilterButtons($("#studio-filters"), studioCategory);
      renderProjects();
    });
    $("#public-filters").addEventListener("click", event => {
      const button = event.target.closest("[data-category]");
      if (!button) return;
      publicCategory = button.dataset.category;
      renderFilterButtons($("#public-filters"), publicCategory);
      const url = new URL(location.href);
      url.searchParams.set("view", "portfolio");
      if (publicCategory === "All") url.searchParams.delete("category");
      else url.searchParams.set("category", publicCategory);
      history.replaceState({}, "", url);
      renderPublicProjects();
    });
    $("#studio-search").addEventListener("input", renderProjects);
    $("#public-search").addEventListener("input", renderPublicProjects);
    $("#overview-project-grid").addEventListener("click", event => {
      const card = event.target.closest("[data-project-id]");
      if (card) showProject(card.dataset.projectId);
    });
    $("#studio-project-grid").addEventListener("click", event => {
      const card = event.target.closest("[data-project-id]");
      if (!card) return;
      const project = state.projects.find(item => item.id === card.dataset.projectId);
      const action = event.target.closest("[data-action]")?.dataset.action;
      if (!action || action === "edit") {
        if (action === "edit") openProjectForm(project);
        else showProject(project.id);
      } else if (action === "share") {
        const url = `${location.origin}${location.pathname}?view=portfolio&project=${encodeURIComponent(project.id)}`;
        shareUrl(url);
      } else if (action === "delete") {
        deleteProject(project).catch(error => {
          showError(`Could not delete the project: ${error.message}`);
          console.error("Project deletion failed:", error);
        });
      } else if (action === "move-up" || action === "move-down") {
        const index = state.projects.indexOf(project);
        const target = action === "move-up" ? index - 1 : index + 1;
        if (target < 0 || target >= state.projects.length) return;
        [state.projects[index], state.projects[target]] = [state.projects[target], state.projects[index]];
        saveState();
        renderProjects();
      }
    });
    $("#public-project-grid").addEventListener("click", event => {
      const card = event.target.closest("[data-project-id]");
      if (card) {
        const url = new URL(location.href);
        url.searchParams.set("view", "portfolio");
        url.searchParams.set("project", card.dataset.projectId);
        history.pushState({}, "", url);
        showProject(card.dataset.projectId);
      }
    });
    $("#detail-content").addEventListener("click", event => {
      const button = event.target.closest("[data-detail-share]");
      if (button) shareUrl(button.dataset.detailShare);
    });
    $("#quick-upload").addEventListener("click", () => $("#quick-file-input").click());
    $("#upload-files").addEventListener("click", () => $("#file-input").click());
    $("#empty-upload").addEventListener("click", () => $("#file-input").click());
    $("#quick-file-input").addEventListener("change", event => uploadFiles(event.target.files).then(() => { event.target.value = ""; }).catch(handleUploadError));
    $("#file-input").addEventListener("change", event => uploadFiles(event.target.files).then(() => { event.target.value = ""; }).catch(handleUploadError));
    $("#resume-input").addEventListener("change", event => uploadFiles(event.target.files, "Resume").then(() => { event.target.value = ""; }).catch(handleUploadError));
    $("#delete-resume").addEventListener("click", () => deleteResume().catch(error => {
      showError(`Could not delete the resume: ${error.message}`);
      console.error("Resume deletion failed:", error);
    }));
    $("#remove-cover").addEventListener("click", () => removeProjectCover().catch(error => {
      showError(`Could not remove the cover: ${error.message}`);
      console.error("Cover deletion failed:", error);
    }));
    $("#file-search").addEventListener("input", renderFiles);
    $("#file-list").addEventListener("click", event => handleFileAction(event));
    $("#recent-files").addEventListener("click", event => {
      if (event.target.closest('[data-action="resume-preview"]')) { showResumePreview().catch(handleUploadError); return; }
      handleFileAction(event);
    });
    $("#preview-dialog").addEventListener("click", event => {
      const button = event.target.closest("[data-preview-download]");
      if (button) {
        const file = state.files.find(item => item.id === button.dataset.previewDownload);
        if (file) downloadFile(file).catch(handleUploadError);
      }
    });
    $("#preview-resume").addEventListener("click", () => showResumePreview().catch(handleUploadError));
    $("#download-resume").addEventListener("click", () => downloadResume().catch(handleUploadError));
    $("#profile-form").addEventListener("submit", event => event.preventDefault());
    $("#save-profile").addEventListener("click", () => {
      const data = Object.fromEntries(new FormData($("#profile-form")).entries());
      state.profile = { ...state.profile, ...data };
      saveState();
      updateContactLinks();
      notify("Profile saved. Your public introduction is up to date.");
    });
    $("#studio").addEventListener("keydown", event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setView("projects");
        $("#studio-search").focus();
      }
    });
    bindDropZone($(".upload-panel"), $("#quick-file-input"));
    window.addEventListener("popstate", () => {
      const params = new URLSearchParams(location.search);
      if (params.has("project") || params.has("category") || params.get("view") === "portfolio") {
        setPublicView(false);
        if (params.has("project")) showProject(params.get("project"));
      } else {
        $("#detail-dialog").close();
        setView("overview");
      }
    });
  }

  async function handleFileAction(event) {
    const button = event.target.closest("[data-file-action]");
    if (!button) return;
    const file = state.files.find(item => item.id === button.dataset.fileId);
    if (!file) return;
    try {
      if (button.dataset.fileAction === "preview") await previewFile(file);
      if (button.dataset.fileAction === "download") await downloadFile(file);
      if (button.dataset.fileAction === "share") await shareUrl(`${location.origin}${location.pathname}?file=${encodeURIComponent(file.id)}`);
      if (button.dataset.fileAction === "delete") await deleteFile(file);
    } catch (error) {
      showError(`Could not open this file: ${error.message}`);
      console.error("File action failed:", error);
    }
  }

  async function init() {
    loadState();
    setTheme(state.theme);
    try {
      db = await openDatabase();
    } catch (error) {
      showError(`${error.message} File uploads will not be available until storage is enabled.`);
      console.error("IndexedDB initialization failed:", error);
    }
    renderFilterButtons($("#studio-filters"), studioCategory);
    renderFilterButtons($("#public-filters"), publicCategory);
    updateProfileForm();
    updateContactLinks();
    $("#resume-updated").textContent = state.resumeUpdated ? `Last updated ${formatAdded(state.resumeUpdated)}` : "Last updated just now";
    renderProjects();
    renderFiles();
    bindEvents();
    applyCoverUrls();
    viewFromLocation();
  }

  init().catch(error => {
    showError(`The studio could not be started: ${error.message}`);
    console.error("Studio initialization failed:", error);
  });
})();
