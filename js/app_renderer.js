function renderApps(lang, text) {
    const container = document.getElementById('dynamic-app-container');
    container.replaceChildren();

    const title = document.createElement('h2');
    title.className = 'section-title';
    title.textContent = text.apps;
    container.append(title);

    const row = document.createElement('div');
    row.className = 'row';
    container.append(row);

    for (const app of appsData) {
        const locale = app.locales[lang];
        if (!locale) continue;

        const col = document.createElement('div');
        col.className = 'col-lg-6 col-xl-4 mb-4';
        col.innerHTML = `
            <div class="card app-card h-100">
                <div class="card-body">
                    <div class="d-flex mb-3">
                        <img src="${app.icon}" class="app-icon me-3" alt="" loading="lazy" decoding="async">
                        <div>
                            <h3 class="card-title"><a href="${locale.lp}" class="text-decoration-none text-primary"></a></h3>
                            <p class="card-text"></p>
                        </div>
                    </div>
                    <div class="d-flex flex-column gap-2">
                        <a href="${locale.lp}" class="btn btn-primary"></a>
                        <div class="store-buttons"></div>
                    </div>
                </div>
            </div>`;
        col.querySelector('.card-title a').textContent = locale.title;
        col.querySelector('.btn-primary').textContent = text.learnMore;

        const description = col.querySelector('.card-text');
        const descriptionLang = locale.description ? lang : app.locales.en?.description ? 'en' : 'ja';
        description.textContent = app.locales[descriptionLang]?.description || '';
        description.lang = homeLanguageTag(descriptionLang);
        description.hidden = !description.textContent;

        const badges = col.querySelector('.store-buttons');
        const android = locale.android || app.android;
        const ios = locale.ios || app.ios;
        if (android && android !== '#') {
            const url = new URL(android);
            url.searchParams.set('hl', { zh_CN: 'zh-CN', zh_TW: 'zh-TW' }[lang] || homeLanguageTag(lang));
            badges.append(storeBadge(app.id, url.href, 'Google Play',
                '/commonImages/badgeAndroid/GetItOnGooglePlay_Badge_Web_color_English.png'));
        }
        if (ios && ios !== '#') {
            badges.append(storeBadge(app.id, ios, 'App Store',
                '/commonImages/badgeiOSAppStore/Download_on_the_App_Store_Badge_US-UK_RGB_blk_092917.svg'));
        }

        const iosNote = locale.iosNote || app.iosNote;
        if (ios && iosNote) {
            const note = document.createElement('p');
            note.className = 'card-text text-muted small text-center mb-0';
            note.textContent = iosNote;
            note.lang = locale.iosNote ? homeLanguageTag(lang) : 'en';
            badges.after(note);
        }
        row.append(col);
    }
}

function storeBadge(appId, href, store, imagePath) {
    const link = document.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'app-store-badge';
    link.dataset.analyticsApp = appId;
    const image = document.createElement('img');
    image.src = imagePath;
    image.alt = store;
    image.height = 40;
    image.loading = 'lazy';
    image.decoding = 'async';
    link.append(image);
    return link;
}
