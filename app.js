async function load() {
    let data = null;
    try {
        const res = await fetch('data.json?ts=' + Date.now(), { cache: 'no-store' });
        if (res.ok) data = await res.json();
    } catch (e) {}
    if (!data && window.FALLBACK_DATA) data = window.FALLBACK_DATA;
    if (!data) return;
    render(data);
}

function render(data) {
    document.getElementById('updated').textContent = 'آخر تحديث: ' + data.updated;
    document.getElementById('stats').innerHTML = data.stats.map(s =>
        `<div class="stat"><span class="l">${s.label}</span><span class="v${s.empty ? ' empty' : ''}">${s.value}</span><span class="n">${s.note}</span></div>`
    ).join('');

    document.getElementById('channels').innerHTML = data.channels.map(ch => `
        <div class="ch"><h3>${ch.name} <span class="tag">${ch.tag}</span></h3>
        ${ch.platforms.map(p => p.pending
            ? `<div class="plat"><span class="pn">${p.name}</span><span class="nums pending">لسه</span></div>`
            : `<div class="plat"><span class="pn">${p.name}<small>${p.handle || ''}</small></span><span class="nums">${nums(p)}</span></div>`
        ).join('')}</div>`
    ).join('');

    document.getElementById('videos-date').textContent = data.videosDate;
    document.getElementById('videos').innerHTML = data.videos.map(v => `
        <div class="vid">
            <div class="top"><span class="time">${v.time}</span><span class="badge">${v.status}</span></div>
            <h4>${v.title}</h4>
            <p class="meta">${v.channel}</p>
            ${v.url ? `<a href="${v.url}" target="_blank" rel="noreferrer">افتح الفيديو</a>` : ''}
        </div>`
    ).join('');

    const max = Math.max(...data.top.map(t => t.value), 1);
    document.getElementById('bars').innerHTML = data.top.map(t => `
        <div class="bar">
            <div class="bh"><span>${t.title}</span><span class="bv">${t.views}</span></div>
            <div class="track"><div class="fill" style="width:${Math.max(6, Math.round(t.value / max * 100))}%"></div></div>
            <span class="ch2">${t.channel}</span>
        </div>`
    ).join('');

    document.getElementById('note').textContent = data.note;
}

function nums(p) {
    const parts = [];
    if (p.followers != null) parts.push(`<b>${p.followers}</b> متابع`);
    if (p.views != null) parts.push(`<b>${p.views}</b> مشاهدة`);
    if (p.videos != null) parts.push(`<b>${p.videos}</b> فيديو`);
    if (p.likes != null) parts.push(`<b>${p.likes}</b> لايك`);
    return parts.join(' · ');
}

load();

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
}
