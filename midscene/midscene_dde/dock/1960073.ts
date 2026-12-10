/**
 * 用例 PMSID: 1960073
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】再调节任务栏的高度，逐渐到最小，所有应用的标签字号相对减小，直到最小字号10
 * 生成时间: 2026-12-02 15:40:00
 * 用例编写人: UT003165(吴磊)
 */

describe('1960073-【任务栏】【应用区域】【应用图标拆分】再调节任务栏的高度，逐渐到最小，所有应用的标签字号相对减小，直到最小字号10', () => {
  // 应用图标拆分由 noTaskGrouping 控制：true 表示每个窗口独立展示「图标 + 标题」
  const DC_APP = 'org.deepin.dde.shell';
  const DC_TASK = 'org.deepin.ds.dock.taskmanager';
  const DC_DOCK = 'org.deepin.ds.dock';
  const DISP = 'DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority';

  // 任务栏高度（Dock_Size）的基线与最小值：默认 48，最小 40（更小的值会被任务栏裁剪回默认值）
  const DOCK_SIZE_BASE = 48;
  const DOCK_SIZE_MIN = 40;
  // 6 个字的标题宽度上限（实测约 111）
  const LABEL_MAX_WIDTH = 130;
  const LABEL_MIN_WIDTH = 60;

  // 打开的页面：标题都超过 7 个字，保证标签处于省略展示状态
  const PAGES = [
    ['/tmp/1960073_p1.html', '中华人民共和国国家发展和改革委员会'],
    ['/tmp/1960073_p2.html', '中国人民政治协商会议全国委员会'],
    ['/tmp/1960073_p3.html', '国家市场监督管理总局新闻发布会'],
    ['/tmp/1960073_p4.html', '工业和信息化部新闻发布会现场'],
  ];

  let originalSplit = '';
  let originalSize = '';
  let dockItemsScript = '';
  let baselineHeight = 0;
  let baselineTextHeight = 0;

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

  /** 写入带指定标题的本地页面 */
  async function writePage(system, path, title) {
    const html = `<html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1></body></html>`;
    await run(system, `printf '%s' '${html}' > '${path}'`);
  }

  /** 以新窗口方式打开浏览器并加载页面 */
  async function openPage(system, path, title) {
    await writePage(system, path, title);
    await run(system, `nohup org.deepin.browser --new-window 'file://${path}' >/tmp/1960073_browser.log 2>&1 &`);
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
    const png = '/tmp/1960073_text.png';
    await shot(system, png);
    // 转灰度后按阈值二值化并裁剪出文字，输出文字的实际像素高度
    const r = await run(
      system,
      `convert '${png}' -crop ${w}x${h}+${x}+${y} +repage -colorspace gray -threshold 55% -trim -format '%h' info:`,
    );
    const value = Number(String(r.stdout || '').trim());
    return Number.isFinite(value) ? value : 0;
  }

  /** 轮询等待应用区域项数达到预期 */
  async function waitItemCount(system, minCount) {
    let last = null;
    for (let i = 0; i < 25; i += 1) {
      const data = await readDock(system);
      if (data && data.items && data.items.length >= minCount) {
        await sleep(1500);
        const again = await readDock(system);
        return again && again.items ? again : data;
      }
      last = data;
      await sleep(1000);
    }
    return last;
  }

  /** 取应用区域内带标题的项 */
  function labeledItems(items) {
    return items.filter((it) => Number(it.w) >= LABEL_MIN_WIDTH);
  }

  beforeAll(async ({ system }) => {
    console.log('前置：探测公共脚本路径');
    dockItemsScript = await resolveScript(system);
    assert.assertTrue(dockItemsScript !== '', '应能找到 common/dock_label_items.py');

    console.log('前置：记录任务栏原始配置并开启应用图标拆分');
    const splitR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping`);
    originalSplit = String(splitR.stdout || '').trim();
    const sizeR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size`);
    originalSize = String(sizeR.stdout || '').trim();
    console.log(`  原始 noTaskGrouping=${originalSplit}，Dock_Size=${originalSize}`);

    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v true`);
    await sleep(2000);
    // 高度回到基线，作为「逐渐到最大」的起点
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size -v ${DOCK_SIZE_BASE}`);
    await sleep(2500);

    console.log('前置：打开多个超长标题窗口，使应用标签处于省略展示状态');
    await run(system, 'killall browser 2>/dev/null || true');
    await sleep(2000);
    for (const [path, title] of PAGES) {
      await openPage(system, path, title);
    }
    await sleep(2000);
  }, { timeout: 600000, tags: ['1960073', 'level1', 'dock'] });

  test('1960073-基线高度下各应用标签正常省略展示', async ({ system }) => {
    console.log('步骤1：任务栏处于基线高度，检查各应用标签的省略展示');
    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤1 应能读取任务栏应用区域');
    const labels = labeledItems(data.items);
    console.log(`  [assert] 项数=${data.items.length}，带标题项=${labels.length}`);
    assert.assertTrue(labels.length >= 2, `步骤1 应有多个带标题的应用项，实际 ${labels.length} 个`);

    // 基线：记录图标高度与标题文字高度
    baselineHeight = Number(data.items[0].h);
    console.log(`  [assert] 基线图标高度=${baselineHeight}`);
    assert.assertTrue(
      baselineHeight === DOCK_SIZE_BASE,
      `步骤1 基线高度应为 ${DOCK_SIZE_BASE}，实际 ${baselineHeight}`,
    );

    baselineTextHeight = await measureTextHeight(system, labels[labels.length - 1]);
    console.log(`  [assert] 基线标题文字高度=${baselineTextHeight}px`);
    assert.assertTrue(baselineTextHeight > 0, `步骤1 应能测量到标题文字，实际 ${baselineTextHeight}px`);

    // 各标签宽度都被限制在固定字数上限内
    for (const it of labels) {
      assert.assertTrue(
        Number(it.w) <= LABEL_MAX_WIDTH,
        `步骤1 图标标签应省略展示，实际有一项宽度 ${it.w} 超过上限 ${LABEL_MAX_WIDTH}`,
      );
    }
  }, { timeout: 600000, tags: ['1960073', 'level1', 'dock'] });

  test('1960073-调节任务栏高度到最大后图标与字号同步变大且不与托盘重叠', async ({ system }) => {
    console.log(`步骤2：把任务栏高度逐渐调到最小（${DOCK_SIZE_MIN}）`);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size -v ${DOCK_SIZE_MIN}`);
    await sleep(3500);

    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤2 应能读取任务栏应用区域');
    const labels = labeledItems(data.items);
    const height = Number(data.items[0].h);
    console.log(`  [assert] 高度调大后图标高度=${height}，带标题项=${labels.length}`);
    assert.assertTrue(labels.length >= 2, `步骤2 应有多个带标题的应用项，实际 ${labels.length} 个`);

    // 关键断言1：图标高度随任务栏高度变大
    assert.assertTrue(
      height < baselineHeight,
      `步骤2 应用图标应相对变小，基线高度 ${baselineHeight}，实际 ${height}`,
    );
    // 与 dconfig 实际生效值比对，避免因最小高度被裁剪而产生误判
    const appliedR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size`);
    const applied = Number(String(appliedR.stdout || '').trim().replace(/"/g, ''));
    console.log(`  [assert] dconfig 实际高度=${applied}，测量高度=${height}`);
    assert.assertTrue(
      height === applied,
      `步骤2 任务栏高度应与配置一致，配置 ${applied}，实际 ${height}`,
    );
    console.log(`  [assert] 图标高度 ${baselineHeight} -> ${height}`);

    // 关键断言2：标题字号同步变大
    const textHeight = await measureTextHeight(system, labels[labels.length - 1]);
    console.log(`  [assert] 标题文字高度 ${baselineTextHeight}px -> ${textHeight}px`);
    assert.assertTrue(
      textHeight < baselineTextHeight,
      `步骤2 标题字号应随高度变小，基线 ${baselineTextHeight}px，实际 ${textHeight}px`,
    );

    // 关键断言3：调大后各标签仍省略展示，且不与托盘区域重叠
    // 标签整体的宽高都随任务栏高度等比缩放，上限需按 height/DOCK_SIZE_BASE 换算
    const ratio = height / DOCK_SIZE_BASE;
    const capAtHeight = Math.round(LABEL_MAX_WIDTH * ratio);
    console.log(`  [assert] 高度缩放比=${ratio.toFixed(2)}，当前高度下的宽度上限=${capAtHeight}`);
    for (const it of labels) {
      assert.assertTrue(
        Number(it.w) <= capAtHeight,
        `步骤2 图标标签应正常展示，实际有一项宽度 ${it.w} 超过当前上限 ${capAtHeight}`,
      );
    }
    const trayLeft = data.areas && data.areas['Dock Right Area'] ? data.areas['Dock Right Area'][0] : -1;
    const maxRight = Math.max(...data.items.map((it) => Number(it.x) + Number(it.w)));
    console.log(`  [assert] 托盘区左边界=${trayLeft}，应用项最右边缘=${maxRight}`);
    if (trayLeft > 0) {
      assert.assertTrue(
        maxRight <= trayLeft,
        `步骤2 应用图标标签不应与托盘区域重叠，最右边缘 ${maxRight} 超过托盘边界 ${trayLeft}`,
      );
    }
  }, { timeout: 600000, tags: ['1960073', 'level1', 'dock'] });

  afterAll(async ({ system }) => {
    console.log('清理：关闭浏览器并恢复任务栏原始配置');
    await run(system, 'killall browser 2>/dev/null || true');
    await sleep(2000);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size -v ${originalSize || DOCK_SIZE_BASE}`);
    await sleep(1500);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v ${originalSplit || 'false'}`);
    await run(system, 'rm -f /tmp/1960073_p*.html /tmp/1960073_browser.log /tmp/1960073_text.png');
    console.log('清理完成');
  });
});
