/**
 * 用例 PMSID: 1960069
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】打开多个应用，全部标签都出现省略形式，标签字体大小保持不变
 * 生成时间: 2026-12-02 14:35:00
 * 用例编写人: UT003165(吴磊)
 */

describe('1960069-【任务栏】【应用区域】【应用图标拆分】打开多个应用，全部标签都出现省略形式，标签字体大小保持不变', () => {
  // 应用图标拆分由 noTaskGrouping 控制：true 表示每个窗口独立展示「图标 + 标题」
  const DC_APP = 'org.deepin.dde.shell';
  const DC_TASK = 'org.deepin.ds.dock.taskmanager';
  const DC_DOCK = 'org.deepin.ds.dock';
  const DISP = 'DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority';

  // 纯图标项宽度（AT-SPI 逻辑像素），用于判断应用图标本身尺寸是否变化
  const ICON_ONLY_WIDTH = 30;
  // 带标题项的最小宽度
  const LABEL_MIN_WIDTH = 60;
  // 6 个字的标题宽度上限（实测约 111），超过该值说明未按最大字数截断
  const LABEL_MAX_WIDTH = 130;

  // 步骤1 打开的短名称页面（标题都小于 7 个字）
  const PAGES_STEP1 = [
    ['/tmp/1960069_p1.html', '音乐'],
    ['/tmp/1960069_p2.html', '编辑器'],
    ['/tmp/1960069_p3.html', '计算器'],
  ];
  // 步骤2 继续打开的页面，用于把应用区域挤满并触发全部标签省略
  const PAGES_STEP2 = [
    ['/tmp/1960069_p4.html', '超长标题的应用窗口一'],
    ['/tmp/1960069_p5.html', '超长标题的应用窗口二'],
    ['/tmp/1960069_p6.html', '超长标题的应用窗口三'],
    ['/tmp/1960069_p7.html', '超长标题的应用窗口四'],
  ];

  let originalSplit = '';
  let originalPosition = '';
  let dockItemsScript = '';
  // 步骤1 记录的图标高度基线，供步骤2 比对图标大小是否变化
  let iconHeightBase = 0;
  // 步骤1 记录的标题文字像素高度基线，用于判断标签字体是否变化
  let fontSizeBase = 0;

  /** 延时等待 */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** 执行带 DISPLAY 的系统命令 */
  async function run(system, cmd) {
    return system.exec(`${DISP} ${cmd} 2>/dev/null || true`);
  }

  /** 探测可用的公共脚本路径（CI 与本机部署的 TESTCASE_DIR 取值不同） */
  async function resolveScript(system) {
    const candidates = [
      `${process.env.TESTCASE_DIR || ''}midscene_dde/common/dock_label_items.py`,
      '/home/uos/midscene_dde/common/dock_label_items.py',
      `${process.env.TESTCASE_DIR || ''}common/dock_label_items.py`,
    ];
    for (const p of candidates) {
      const r = await system.exec(`${DISP} test -f '${p}' && echo ok 2>/dev/null || true`);
      if (String(r.stdout || '').includes('ok')) {
        console.log(`  [info] 使用公共脚本: ${p}`);
        return p;
      }
    }
    return '';
  }

  /** 读取任务栏应用区域各项几何与托盘区边界 */
  async function readDock(system) {
    if (!dockItemsScript) {
      return null;
    }
    const r = await system.exec(`${DISP} python3 ${dockItemsScript} 2>/dev/null || true`);
    const text = String(r.stdout || '').trim();
    const start = text.indexOf('{');
    if (start < 0) {
      return null;
    }
    try {
      return JSON.parse(text.slice(start));
    } catch (e) {
      return null;
    }
  }

  /** 托盘区域的左边界（AT-SPI 坐标） */
  function getTrayLeft(data) {
    if (!data || !data.areas) {
      return -1;
    }
    const right = data.areas['Dock Right Area'];
    return right ? right[0] : -1;
  }

  /** 轮询等待应用区域项数达到预期（等待新窗口的图标标签渲染完成） */
  async function waitItemCount(system, minCount) {
    let last = null;
    for (let i = 0; i < 25; i += 1) {
      const data = await readDock(system);
      if (data && data.items && data.items.length >= minCount) {
        // 再等一拍，确保宽度与高度稳定
        await sleep(1200);
        const again = await readDock(system);
        return again && again.items ? again : data;
      }
      last = data;
      await sleep(1000);
    }
    return last;
  }

  /** 写入带指定标题的本地页面 */
  async function writePage(system, path, title) {
    const html = `<html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1></body></html>`;
    await run(system, `printf '%s' '${html}' > '${path}'`);
  }

  /** 以新窗口方式打开浏览器并加载页面，确保新增一个「图标+标题」项 */
  async function openPage(system, path, title) {
    console.log(`  [info] 打开窗口: ${title}`);
    await writePage(system, path, title);
    await run(system, `nohup org.deepin.browser --new-window 'file://${path}' >/tmp/1960069_browser.log 2>&1 &`);
    await sleep(6000);
  }

  /** 截取屏幕并保存 */
  async function shot(system, path) {
    await run(system, `ffmpeg -hide_banner -loglevel error -f x11grab -draw_mouse 0 -video_size 2560x1600 -i :0 -frames:v 1 -y '${path}'`);
    return path;
  }

  /** 测量指定区域内标题文字的像素高度（AT-SPI 坐标 × 1.25 = 屏幕坐标） */
  async function measureTextHeight(system, item) {
    const scale = 1.25;
    const x = Math.round(item.x * scale) + 4;
    const y = Math.round(item.y * scale) + 2;
    const w = Math.max(8, Math.round(item.w * scale) - 8);
    const h = Math.max(8, Math.round(item.h * scale) - 4);
    const png = '/tmp/1960069_text.png';
    await shot(system, png);
    // 转灰度后二值化并裁剪出文字，输出文字实际像素高度
    const r = await run(
      system,
      `convert '${png}' -crop ${w}x${h}+${x}+${y} +repage -colorspace gray -threshold 55% -trim -format '%h' info:`,
    );
    const value = Number(String(r.stdout || '').trim());
    return Number.isFinite(value) ? value : 0;
  }

  /** 统计纯图标项与带标题项，并给出高度集合 */
  function summarize(items) {
    const iconOnly = items.filter((it) => Number(it.w) <= ICON_ONLY_WIDTH + 6);
    const labeled = items.filter((it) => Number(it.w) >= LABEL_MIN_WIDTH);
    // 用普通数组去重排序：避免 Array.from(Set) 推导成 unknown[]，同时不用 includes 以兼容 ES2015 编译目标
    const heights = [];
    for (const it of items) {
      const h = Number(it.h);
      if (heights.indexOf(h) === -1) {
        heights.push(h);
      }
    }
    heights.sort((a, b) => a - b);
    return { iconOnly, labeled, heights };
  }

  beforeAll(async ({ system, uos }) => {
    console.log('前置：探测公共脚本路径');
    dockItemsScript = await resolveScript(system);
    assert.assertTrue(dockItemsScript !== '', '应能找到 common/dock_label_items.py');
    console.log(`  公共脚本: ${dockItemsScript}`);

    console.log('前置：记录并开启应用图标拆分');
    const splitR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping`);
    originalSplit = String(splitR.stdout || '').trim();
    const posR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Position`);
    originalPosition = String(posR.stdout || '').trim();
    console.log(`  原始 noTaskGrouping=${originalSplit}，Position=${originalPosition}`);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v true`);
    await sleep(2000);

    console.log('前置：清理已有窗口，保证应用区域从空开始');
    await run(system, 'wmctrl -l | grep -vE "org.deepin.ds.dock|Task Manager" | awk \'{print $1}\' | xargs -r -n1 wmctrl -i -c');
    await sleep(3000);
    await uos.showDesktop();
    await sleep(2000);
  });

  test(
    '1960069-打开多个短名称应用后各图标标签正常展示',
    async ({ system, uos }) => {
      console.log('步骤1：依次打开多个不同长度名称（都小于 7 个字）的应用');
      for (const [path, title] of PAGES_STEP1) {
        await openPage(system, path, title);
      }

      const data = await waitItemCount(system, 1);
      assert.assertTrue(data !== null, '步骤1 应能读取任务栏应用区域');
      const items = data.items;
      const { labeled, heights } = summarize(items);
      console.log(`  [assert] 项数=${items.length}，宽度=${items.map((it) => it.w).join(',')}`);
      console.log(`  [assert] 高度集合=${heights.join(',')}，带标题项=${labeled.length}`);

      // 拆分模式下打开的窗口都应展示图标+标题
      assert.assertTrue(labeled.length >= 2, `步骤1 应有多个带标题的应用项，实际 ${labeled.length} 个`);

      // 高度只有一种取值，说明各应用图标的尺寸一致
      assert.assertTrue(
        heights.length === 1,
        `步骤1 各应用图标高度应一致，实际出现 ${heights.length} 种高度：${heights.join(',')}`,
      );

      const trayLeft = getTrayLeft(data);
      const maxRight = Math.max(...items.map((it) => it.x + it.w));
      console.log(`  [assert] 托盘区左边界=${trayLeft}，应用项最右边缘=${maxRight}`);
      if (trayLeft > 0) {
        assert.assertTrue(
          maxRight <= trayLeft,
          `步骤1 应用图标标签不应与托盘区域重叠，最右边缘 ${maxRight} 超过托盘边界 ${trayLeft}`,
        );
      }

      // 记录步骤1 的图标高度与标题文字高度作为基线
      iconHeightBase = heights[0];
      fontSizeBase = await measureTextHeight(system, labeled[labeled.length - 1]);
      console.log(`  [assert] 基线标题文字高度=${fontSizeBase}px`);
      assert.assertTrue(fontSizeBase > 0, `步骤1 应能测量到标题文字，实际 ${fontSizeBase}px`);
      console.log(`  [info] 记录图标高度基线=${heights[0]}`);
    },
    { timeout: 600000, tags: ['1960069', 'level1', 'dock'] },
  );

  test(
    '1960069-继续打开应用后所有标签省略但图标大小不变',
    async ({ system, uos }) => {
      console.log('步骤2：继续再打开多个新的应用，挤压应用区域使全部标签出现省略');
      for (const [path, title] of PAGES_STEP2) {
        await openPage(system, path, title);
      }

      const data = await waitItemCount(system, 8);
      assert.assertTrue(data !== null, '步骤2 应能读取任务栏应用区域');
      const items = data.items;
      const { labeled, heights } = summarize(items);
      console.log(`  [assert] 项数=${items.length}，宽度=${items.map((it) => it.w).join(',')}`);
      console.log(`  [assert] 高度集合=${heights.join(',')}，带标题项=${labeled.length}`);

      // 关键断言1：图标高度与步骤1 保持一致
      const baseHeight = iconHeightBase;
      assert.assertTrue(
        heights.length === 1 && heights[0] === baseHeight,
        `步骤2 所有应用图标大小应保持不变，基线高度 ${baseHeight}，实际高度集合 ${heights.join(',')}`,
      );
      console.log(`  [assert] 图标高度保持 ${baseHeight} 不变`);

      // 关键断言：标签字体（标题文字像素高度）与步骤1 保持一致
      const fontSize = await measureTextHeight(system, labeled[labeled.length - 1]);
      console.log(`  [assert] 标题文字高度 ${fontSizeBase}px -> ${fontSize}px`);
      assert.assertTrue(
        fontSize === fontSizeBase,
        `步骤2 标签字体大小应保持不变，基线 ${fontSizeBase}px，实际 ${fontSize}px`,
      );

      // 关键断言2：应用区域被挤压后，各标签宽度都被限制在固定字数上限内（即全部省略展示）
      assert.assertTrue(labeled.length >= 4, `步骤2 应有多个带标题的应用项，实际 ${labeled.length} 个`);
      for (const it of labeled) {
        assert.assertTrue(
          it.w <= LABEL_MAX_WIDTH,
          `步骤2 挤压后所有图标标签都应省略展示，实际有一项宽度 ${it.w} 超过上限 ${LABEL_MAX_WIDTH}`,
        );
      }
      console.log(`  [assert] 所有带标题项宽度均在上限 ${LABEL_MAX_WIDTH} 内`);

      // 关键断言3：应用区域仍不与托盘区域重叠
      const trayLeft = getTrayLeft(data);
      const maxRight = Math.max(...items.map((it) => it.x + it.w));
      console.log(`  [assert] 托盘区左边界=${trayLeft}，应用项最右边缘=${maxRight}`);
      if (trayLeft > 0) {
        assert.assertTrue(
          maxRight <= trayLeft,
          `步骤2 应用图标标签不应与托盘区域重叠，最右边缘 ${maxRight} 超过托盘边界 ${trayLeft}`,
        );
      }
    },
    { timeout: 600000, tags: ['1960069', 'level2', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('清理：关闭应用窗口并恢复任务栏原始配置');
    await run(system, 'killall browser 2>/dev/null || true');
    await sleep(2000);
    await run(system, 'rm -f /tmp/1960069_p*.html /tmp/1960069_browser.log');
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v ${originalSplit || 'false'}`);
    await sleep(1200);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${originalPosition || 'bottom'}`);
    console.log('清理完成');
  });
});
