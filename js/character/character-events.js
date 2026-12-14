/**
 * 人物大事件展示模块
 * 地图上的事件卡片（覆盖层）
 * 显示：事件标题 + 时间地点 + 相关图片 + 第一人称叙事文字 + 参与者头像
 *
 * 事件数据结构（由 scripts/parse-md.mjs 自动生成）：
 *   event = {
 *     title: '一、身世：楚国将门之后',
 *     subtitle: '楚国将门之后',
 *     year: -232,
 *     location: '江苏·宿迁',
 *     text: '我是下相...',
 *     images: [ { url, alt, caption? } ],
 *   }
 */

window.CharacterEvents = (function() {

  let currentEvent = null;
  let currentCharacter = null;

  function show(event, character) {
    if (event) currentEvent = event;
    if (character) currentCharacter = character;
    if (!currentEvent) return;

    const panel = document.getElementById('event-display');
    panel.style.display = 'block';

    document.getElementById('event-title').textContent = currentEvent.title;
    document.getElementById('event-meta').textContent =
      `${MainTimeline.formatYear(currentEvent.year)} · ${currentEvent.location || ''}`;

    const importedSource = document.getElementById('event-source');
    if (importedSource) {
      const isImported = currentEvent._imported === true && currentEvent.source?.url;
      importedSource.style.display = isImported ? 'flex' : 'none';
      if (isImported) {
        importedSource.innerHTML = '';
        const note = document.createElement('span');
        note.className = 'event-source-note';
        note.textContent = currentEvent.source.type === 'journey'
          ? '第三人称行迹记述 · 江山时序'
          : '第三人称史料/大事记 · 江山时序';
        const link = document.createElement('a');
        link.href = currentEvent.source.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = '查看来源 ↗';
        importedSource.appendChild(note);
        importedSource.appendChild(link);
      }
    }

    // 渲染图片（如果有）
    renderImages(currentEvent);

    // 正文（使用 innerHTML 以渲染 <strong> 等标签；保留 \n 为换行）
    const body = document.getElementById('event-text');
    body.innerHTML = (currentEvent.text || '').replace(/\n/g, '<br>');

    // 参与者
    renderCollaborators(currentEvent);
  }

  function hide() {
    document.getElementById('event-display').style.display = 'none';
    currentEvent = null;
  }

  function updateByYear(character, year) {
    if (!character || !character.events) { hide(); return; }

    // 找当前年份（或最接近 <= year）的大事件
    let targetEvt = null;
    let targetDist = Infinity;
    character.events.forEach(ev => {
      if (ev.year !== undefined && ev.year <= year) {
        const dist = year - ev.year;
        if (dist < targetDist) { targetDist = dist; targetEvt = ev; }
      }
    });

    // 如果 track 年份比 events 更接近，可能还没到任何事件
    if (targetEvt && year - targetEvt.year <= 40) {
      show(targetEvt, character);
    } else {
      hide();
    }
  }

  // 图片地址：http(s) 绝对地址保持不变；相对路径拼接 IMG_CDN（末尾带 /）
  function resolveImgUrl(url) {
    if (!url) return url;
    if (/^https?:\/\//i.test(url)) return url;
    return (window.IMG_CDN || '') + url;
  }

  function renderImages(event) {
    const container = document.getElementById('event-images');
    container.innerHTML = '';
    container.style.display = 'none';

    if (!event.images || event.images.length === 0) return;

    event.images.forEach(img => {
      const wrap = document.createElement('div');
      wrap.className = 'event-img-wrap';

      const imgUrl = resolveImgUrl(img.url);

      const a = document.createElement('a');
      a.href = imgUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';

      const im = document.createElement('img');
      im.className = 'event-img';
      im.src = imgUrl;
      im.alt = img.alt || event.subtitle || '';
      im.loading = 'lazy';
      // CDN 加载失败时回退到同域原始路径；同域也失败才隐藏
      im.onerror = () => {
        const localUrl = img.url;
        if (imgUrl !== localUrl && !im.dataset.fallback) {
          im.dataset.fallback = '1';
          im.src = localUrl;
          a.href = localUrl;
        } else {
          wrap.style.display = 'none';
        }
      };

      a.appendChild(im);
      wrap.appendChild(a);

      if (img.caption) {
        const cap = document.createElement('div');
        cap.className = 'event-img-caption';
        cap.textContent = img.caption;
        wrap.appendChild(cap);
      }

      container.appendChild(wrap);
    });

    if (container.children.length > 0) {
      container.style.display = 'flex';
    }
  }

  function renderCollaborators(event) {
    const container = document.getElementById('event-collaborators');
    container.innerHTML = '';

    // 人物名匹配（从正文中识别其他收录人物）
    if (currentCharacter) {
      const seen = new Set([currentCharacter.name]);
      const text = event.text || '';
      const allNames = HISTORY_DATA.characters.map(c => c.name);

      // 标题和正文里都搜一下
      ['title', 'subtitle'].forEach(k => {
        const v = event[k] || '';
        allNames.forEach(n => {
          if (seen.has(n)) return;
          if (v.includes(n)) seen.add(n);
        });
      });

      allNames.forEach(n => {
        if (seen.has(n)) return;
        if (text.includes(n)) seen.add(n);
      });

      // 过滤掉一些子串（比如"勾践"包含"勾"这种），按长度降序
      const sorted = [...seen].sort((a, b) => b.length - a.length);
      sorted.forEach(name => {
        if (!name) return;
        const c = HISTORY_DATA.characters.find(x => x.name === name);
        container.appendChild(createAvatar(name, c));
      });
    }
  }

  function createAvatar(name, character) {
    const wrap = document.createElement('div');
    wrap.className = 'collaborator';

    const avatar = document.createElement('div');
    avatar.className = 'collaborator-avatar';
    avatar.textContent = name.charAt(0);

    const label = document.createElement('div');
    label.className = 'collaborator-name';
    label.textContent = name;

    wrap.appendChild(avatar);
    wrap.appendChild(label);

    if (character) {
      wrap.style.cursor = 'pointer';
      wrap.title = `选择「${name}」`;
      wrap.addEventListener('click', () => {
        CharacterList.select(character.id);
      });
    }
    return wrap;
  }

  return {
    show,
    hide,
    updateByYear,
  };
})();
