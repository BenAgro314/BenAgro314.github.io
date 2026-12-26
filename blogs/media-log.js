(() => {
  const dataUrl = "../data/media-log.json";
  const $ = (id) => document.querySelector(`#media-${id}`);
  const list = $("list");
  const summary = $("summary");
  const status = $("status");
  const updated = $("updated");
  const search = $("search");
  const sort = $("sort");
  const reviewed = $("reviewed");
  const reset = $("reset");
  const typeBar = $("types");
  const statusBar = $("statuses");

  // Status labels change with the media type: books are read, movies are watched.
  const verbs = {
    read: { done: "Read", want: "Want to read", current: "Reading now", dropped: "Did not finish" },
    watch: { done: "Watched", want: "Want to watch", current: "Watching now", dropped: "Did not finish" },
    listen: { done: "Listened", want: "Want to listen", current: "Listening now", dropped: "Did not finish" },
    any: { done: "Finished", want: "Want to", current: "In progress", dropped: "Did not finish" }
  };
  const types = {
    book: { label: "Books", one: "book", verbs: verbs.read },
    movie: { label: "Movies", one: "movie", verbs: verbs.watch },
    show: { label: "Shows", one: "show", verbs: verbs.watch },
    podcast: { label: "Podcasts", one: "podcast", verbs: verbs.listen },
    other: { label: "Other", one: "other", verbs: verbs.any },
    all: { label: "All media", one: "", verbs: verbs.any }
  };
  const statuses = ["done", "want", "current", "dropped", "all"];
  const defaults = { type: "book", status: "done", sort: "date" };
  const siteNames = {
    "goodreads.com": "Goodreads",
    "imdb.com": "IMDb",
    "letterboxd.com": "Letterboxd",
    "podcasts.apple.com": "Apple Podcasts",
    "open.spotify.com": "Spotify",
    "youtube.com": "YouTube",
    "wikipedia.org": "Wikipedia"
  };

  const state = { ...defaults };
  const clean = (value) => String(value || "").trim();
  const typeOf = (entry) => (types[entry.type] && entry.type !== "all" ? entry.type : "other");
  const statusLabel = (key, type) => (key === "all" ? "Everything" : types[type].verbs[key]);
  const dateOf = (entry) => entry.finished || entry.added || "";
  const sortTitle = (entry) => clean(entry.title).replace(/^["“'‘]/, "").replace(/^(the|a|an)\s+/i, "");
  const lastName = (entry) => clean(entry.creator).replace(/,?\s+(Jr|Sr)\.?$/, "").split(/\s+/).at(-1) || "";

  const compareTitle = (a, b) => sortTitle(a).localeCompare(sortTitle(b), "en", { numeric: true });
  const compareDate = (a, b) => dateOf(b).localeCompare(dateOf(a));
  const sorters = {
    date: compareDate,
    rating: (a, b) => (b.rating || 0) - (a.rating || 0) || compareDate(a, b),
    title: compareTitle,
    creator: (a, b) => lastName(a).localeCompare(lastName(b)) || clean(a.creator).localeCompare(clean(b.creator)) || compareTitle(a, b),
    year: (a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity) || compareTitle(a, b) || 0
  };

  const initial = (value) => {
    const letter = clean(value).normalize("NFD").charAt(0).toUpperCase();
    return /[A-Z]/.test(letter) ? letter : "#";
  };
  const groupLabel = (entry) => {
    switch (state.sort) {
      case "rating": return entry.rating ? String(entry.rating) : "Unrated";
      case "title": return initial(sortTitle(entry));
      case "creator": return initial(lastName(entry));
      case "year": return entry.year == null ? "Year unknown" : entry.year < 1900 ? "Before 1900" : `${Math.floor(entry.year / 10) * 10}s`;
      default: return dateOf(entry).slice(0, 4) || "Date unknown";
    }
  };

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const link = (href, text, className) => {
    const node = element("a", className, text);
    node.href = href;
    return node;
  };
  // Whole stars as text, then one partly filled star for the remainder (3.5 → three and a half).
  const stars = (rating) => {
    const nodes = ["★".repeat(Math.floor(rating))];
    if (rating % 1) {
      const part = element("span", "media-star-part", "★");
      part.style.setProperty("--fill", `${(rating % 1) * 100}%`);
      nodes.push(part);
    }
    return nodes;
  };
  const formatDate = (value, month = "short") => new Intl.DateTimeFormat("en-US", {
    month, day: "numeric", year: "numeric", timeZone: "UTC"
  }).format(new Date(`${value}T00:00:00Z`));
  const siteName = (url) => {
    const host = new URL(url, window.location.href).hostname.replace(/^www\./, "");
    const known = Object.keys(siteNames).find((name) => host === name || host.endsWith(`.${name}`));
    return known ? siteNames[known] : host;
  };

  const inType = (entry) => state.type === "all" || typeOf(entry) === state.type;
  const inStatus = (entry, key) => key === "all" || entry.status === key;

  const renderEntry = (entry) => {
    const row = element("article", "media-entry");

    const cover = element("div", "media-entry__cover");
    if (entry.cover) {
      const image = document.createElement("img");
      image.loading = "lazy";
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("error", () => image.remove());
      image.src = entry.cover;
      cover.append(image);
    }

    const body = element("div", "media-entry__body");
    const title = element("h3", "media-entry__title");
    title.append(entry.url ? link(entry.url, entry.title) : entry.title);
    body.append(title);

    const year = entry.year == null ? "" : entry.year < 0 ? `${-entry.year} BC` : String(entry.year);
    const kind = state.type === "all" ? types[typeOf(entry)].one : "";
    body.append(element("p", "media-entry__byline", [entry.creator, entry.series, year, kind].map(clean).filter(Boolean).join(" · ")));
    if (clean(entry.review)) body.append(element("p", "media-entry__review", clean(entry.review)));

    const links = element("p", "media-entry__links");
    if (entry.url) links.append(link(entry.url, siteName(entry.url)));
    if (entry.reviewUrl) links.append(entry.url ? " · " : "", link(entry.reviewUrl, "Original review"));
    if (links.childNodes.length) body.append(links);

    const meta = element("div", "media-entry__meta");
    if (entry.rating) {
      const rating = element("span", "media-entry__rating");
      rating.append(...stars(entry.rating));
      rating.setAttribute("role", "img");
      rating.setAttribute("aria-label", `${entry.rating} out of 5 stars`);
      rating.title = `${entry.rating} out of 5`;
      meta.append(rating);
    }
    if (state.status === "all") {
      meta.append(element("span", "media-entry__state", types[typeOf(entry)].verbs[entry.status] || ""));
    }
    const when = dateOf(entry);
    if (when) {
      const date = element("time", "media-entry__date", `${entry.finished ? "Finished" : "Added"} ${formatDate(when)}`);
      date.dateTime = when;
      meta.append(date);
    }

    row.append(cover, body, meta);
    return row;
  };

  const renderTabs = (bar, keys, key, label, count) => {
    const focused = bar.contains(document.activeElement) ? document.activeElement.dataset.value : null;
    bar.replaceChildren(...keys.map((value) => {
      const button = element("button", "", label(value));
      button.type = "button";
      button.dataset.value = value;
      button.setAttribute("aria-pressed", String(state[key] === value));
      button.append(element("span", "", String(count(value))));
      return button;
    }));
    if (focused) bar.querySelector(`[data-value="${focused}"]`)?.focus();
  };

  const saveUrl = () => {
    const params = new URLSearchParams();
    Object.keys(defaults).forEach((key) => { if (state[key] !== defaults[key]) params.set(key, state[key]); });
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  };

  const render = (entries) => {
    const ofType = entries.filter(inType);
    renderTabs(typeBar, Object.keys(types), "type", (value) => types[value].label,
      (value) => (value === "all" ? entries.length : entries.filter((entry) => typeOf(entry) === value).length));
    renderTabs(statusBar, statuses, "status", (value) => statusLabel(value, state.type),
      (value) => ofType.filter((entry) => inStatus(entry, value)).length);
    sort.value = state.sort;

    const term = search.value.trim().toLocaleLowerCase();
    const inList = ofType.filter((entry) => inStatus(entry, state.status));
    const shown = inList
      .filter((entry) => !reviewed.checked || clean(entry.review))
      .filter((entry) => !term || [entry.title, entry.creator, entry.series, entry.review]
        .some((value) => clean(value).toLocaleLowerCase().includes(term)))
      .sort(sorters[state.sort]);

    status.textContent = shown.length === inList.length ? `${shown.length} shown` : `${shown.length} shown of ${inList.length}`;
    list.replaceChildren();
    if (!shown.length) {
      list.append(element("p", "logbook-empty", inList.length ? "Nothing matches those filters." : "Nothing here yet."));
      return;
    }

    const groups = new Map();
    shown.forEach((entry) => {
      const label = groupLabel(entry);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(entry);
    });
    groups.forEach((members, label) => {
      const section = element("section", "log-year");
      const heading = element("h2", "log-year__heading");
      if (state.sort === "rating" && members[0].rating) {
        const rating = element("div", "media-heading-stars");
        rating.append(...stars(members[0].rating));
        rating.setAttribute("role", "img");
        rating.setAttribute("aria-label", `${label} out of 5 stars`);
        heading.append(rating);
      } else {
        heading.append(label);
      }
      heading.append(element("span", "", String(members.length)));
      section.append(heading, ...members.map(renderEntry));
      list.append(section);
    });
  };

  fetch(dataUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Could not load ${dataUrl}`);
      return response.json();
    })
    .then((data) => {
      const entries = data.entries;
      const params = new URLSearchParams(window.location.search);
      if (types[params.get("type")]) state.type = params.get("type");
      if (statuses.includes(params.get("status"))) state.status = params.get("status");
      if (sorters[params.get("sort")]) state.sort = params.get("sort");

      const rated = entries.filter((entry) => entry.rating);
      const average = rated.reduce((total, entry) => total + entry.rating, 0) / (rated.length || 1);
      const finished = entries.filter((entry) => entry.status === "done").length;
      const waiting = entries.filter((entry) => entry.status === "want").length;
      summary.textContent = `${finished} finished · ${waiting} on the list · ${average.toFixed(1)} average rating`;
      if (data.updated) {
        updated.dateTime = data.updated;
        updated.textContent = formatDate(data.updated, "long");
      }

      const update = () => { saveUrl(); render(entries); };
      [[typeBar, "type"], [statusBar, "status"]].forEach(([bar, key]) => {
        bar.addEventListener("click", (event) => {
          const button = event.target.closest("button");
          if (!button) return;
          state[key] = button.dataset.value;
          update();
        });
      });
      sort.addEventListener("change", () => { state.sort = sort.value; update(); });
      search.addEventListener("input", () => render(entries));
      reviewed.addEventListener("change", () => render(entries));
      reset.addEventListener("click", () => {
        Object.assign(state, defaults);
        search.value = "";
        reviewed.checked = false;
        update();
      });
      render(entries);
    })
    .catch((error) => {
      summary.textContent = "Log unavailable";
      status.textContent = error.message;
      list.replaceChildren(element("p", "logbook-empty", "The log data could not be loaded."));
    });
})();
