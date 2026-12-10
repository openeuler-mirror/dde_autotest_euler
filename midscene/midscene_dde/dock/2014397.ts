/**
 * 用例 PMSID: 2014397
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】应用区域被占满时切换任务栏位置，各窗口图标完整保留且不与托盘区域重叠
 * 生成时间: 2026-12-02 16:15:00
 * 用例编写人: UT003165(吴磊)
 */

describe('2014397-【任务栏】【应用区域】【应用图标拆分】应用区域被占满时切换任务栏位置，各窗口图标完整保留且不与托盘区域重叠', () => {
  // 应用图标拆分由 noTaskGrouping 控制：true 表示每个窗口独立展示「图标 + 标题」
  const DC_APP = 'org.deepin.dde.shell';
  const DC_TASK = 'org.deepin.ds.dock.taskmanager';
  const DC_DOCK = 'org.deepin.ds.dock';
  const DISP = 'DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority';

  const LABEL_MIN_WIDTH = 60;
  const LABEL_MAX_WIDTH = 130;
  const DOCK_SIZE_BASE = 48;

  // 依次切换的任务栏位置，覆盖上、右、左三个方向（bottom 作为基线在步骤1 校验）
  const POSITIONS = [
    ['left', '左侧'],
    ['top', '上方'],
    ['right', '右侧'],
  ];

  const PAGES = [
    ['/tmp/2014397_p1.html', '中华人民共和国国家发展和改革委员会'],
    ['/tmp/2014397_p2.html', '中国人民政治协商会议全国委员会'],
    ['/tmp/2014397_p3.html', '国家市场监督管理总局新闻发布会'],
    ['/tmp/2014397_p4.html', '工业和信息化部新闻发布会现场'],
    ['/tmp/2014397_p5.html', '国家统计局国民经济运行情况'],
  ];

  let originalSplit = '';
  let originalPosition = '';
  let dockItemsScript = '';
  let baselineCount = 0;

  /** 延时等待 */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** 执行带 DISPLAY 的系统命令 */
  async function run(system, cmd) {
    return system.exec(`${DISP} ${cmd} 2>/dev/null || true`);
  }

  /** 探测可用的公共脚本路径 */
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

  /** 读取任务栏应用区域各项几何与各分区边界 */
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
    await run(system, `nohup org.deepin.browser --new-window 'file://${path}' >/tmp/2014397_browser.log 2>&1 &`);
    await sleep(6000);
  }

  /** 轮询等待应用区域项数达到预期（切换位置后需要等待重新布局） */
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

  /** 两个矩形是否相交：[x, y, w, h] */
  function intersects(a, b) {
    return !(
      a[0] + a[2] <= b[0] ||
      b[0] + b[2] <= a[0] ||
      a[1] + a[3] <= b[1] ||
      b[1] + b[3] <= a[1]
    );
  }

  /** 找出承载应用项的分区名称 */
  function findAppAreaName(areas, items) {
    const first = items[0];
    for (const name of Object.keys(areas)) {
      const r = areas[name];
      if (
        first.x >= r[0] &&
        first.x <= r[0] + r[2] &&
        first.y >= r[1] &&
        first.y <= r[1] + r[3]
      ) {
        return name;
      }
    }
    return '';
  }

  /** 校验当前任务栏位置下的应用图标标签展示是否正常 */
  function verifyLayout(data, stepName) {
    const items = data.items;
    assert.assertTrue(items.length > 0, `${stepName} 应用区域应有图标项`);

    // 切换位置后应用项数量不应减少，说明各窗口的图标标签都正常保留
    assert.assertTrue(
      items.length >= baselineCount,
      `${stepName} 应用项数量应与基线一致，基线 ${baselineCount}，实际 ${items.length}`,
    );

    const areas = data.areas || {};
    const appAreaName = findAppAreaName(areas, items);
    // 任务栏在上下方时为横向排布、在左右侧时为竖向排布，标签沿长轴展开
    const areaRect = areas[appAreaName];
    const horizontal = !areaRect || Number(areaRect[2]) >= Number(areaRect[3]);
    const dimOf = (it) => (horizontal ? Number(it.w) : Number(it.h));
    console.log(`  [assert] 排布方向=${horizontal ? '横向' : '竖向'}`);

    const labels = items.filter((it) => dimOf(it) >= LABEL_MIN_WIDTH);
    console.log(`  [assert] 项数=${items.length}，带标题项=${labels.length}`);
    console.log(`  [info] 各项 w=${items.map((it) => it.w).join(',')}`);
    console.log(`  [info] 各项 h=${items.map((it) => it.h).join(',')}`);

    if (horizontal) {
      // 横向任务栏：各窗口应展示「图标 + 标题」，且标题被截断到固定字数宽度
      assert.assertTrue(labels.length >= 2, `${stepName} 应有多个带标题的应用项，实际 ${labels.length} 个`);
      for (const it of labels) {
        assert.assertTrue(
          dimOf(it) <= LABEL_MAX_WIDTH,
          `${stepName} 图标标签应被截断到固定字数宽度，实际有一项长轴尺寸 ${dimOf(it)} 超过上限 ${LABEL_MAX_WIDTH}`,
        );
      }
    } else {
      // 竖向任务栏：任务栏自身不展示标题，各窗口以纯图标形式完整保留
      assert.assertTrue(
        labels.length === 0,
        `${stepName} 竖向任务栏应以纯图标展示，实际出现 ${labels.length} 个带标题项`,
      );
      console.log('  [assert] 竖向任务栏以纯图标展示，各窗口图标完整保留');
    }

    console.log(`  [assert] 承载应用项的分区=${appAreaName || '(未识别)'}`);
    let checked = 0;
    for (const name of Object.keys(areas)) {
      if (name === appAreaName) {
        continue;
      }
      const rect = areas[name];
      for (const it of items) {
        assert.assertFalse(
          intersects([it.x, it.y, it.w, it.h], rect),
          `${stepName} 应用图标标签不应与分区 ${name} 重叠，项(x=${it.x},w=${it.w}) 与之相交`,
        );
        checked += 1;
      }
    }
    console.log(`  [assert] 已完成 ${checked} 次与托盘分区的重叠校验`);
  }

  beforeAll(async ({ system }) => {
    console.log('前置：探测公共脚本路径');
    dockItemsScript = await resolveScript(system);
    assert.assertTrue(dockItemsScript !== '', '应能找到 common/dock_label_items.py');

    console.log('前置：记录任务栏原始配置并开启应用图标拆分');
    const splitR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping`);
    originalSplit = String(splitR.stdout || '').trim();
    const posR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Position`);
    originalPosition = String(posR.stdout || '').trim().replace(/"/g, '');
    console.log(`  原始 noTaskGrouping=${originalSplit}，Position=${originalPosition}`);

    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v true`);
    await sleep(2000);
    // 回到基线位置与高度
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v bottom`);
    await sleep(2000);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Dock_Size -v ${DOCK_SIZE_BASE}`);
    await sleep(2000);

    console.log('前置：打开多个超长标题窗口，把应用区域占满');
    await run(system, 'killall browser 2>/dev/null || true');
    await sleep(2000);
    for (const [path, title] of PAGES) {
      await openPage(system, path, title);
    }
    await sleep(2000);
  });

  test('2014397-任务栏在下方时应用图标标签正常展示且不重叠', async ({ system }) => {
    console.log('步骤1：任务栏位于下方，检查应用区域占满时的图标标签展示');
    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤1 应能读取任务栏应用区域');
    baselineCount = data.items.length;
    console.log(`  [info] 记录基线项数=${baselineCount}`);
    verifyLayout(data, '步骤1');
  }, { timeout: 600000, tags: ['2014397', 'level2', 'dock'] });

  test('2014397-切换任务栏到左侧后图标标签展示正常', async ({ system }) => {
    console.log('步骤2：把任务栏位置切换到左侧');
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${POSITIONS[0][0]}`);
    await sleep(4000);
    const applied = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Position`);
    console.log(`  [assert] dconfig 位置=${String(applied.stdout || '').trim().replace(/"/g, '')}`);
    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤2 应能读取任务栏应用区域');
    verifyLayout(data, `步骤2(${POSITIONS[0][1]})`);
  }, { timeout: 600000, tags: ['2014397', 'level2', 'dock'] });

  test('2014397-切换任务栏到上方后图标标签展示正常', async ({ system }) => {
    console.log('步骤3：把任务栏位置切换到上方');
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${POSITIONS[1][0]}`);
    await sleep(4000);
    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤3 应能读取任务栏应用区域');
    verifyLayout(data, `步骤3(${POSITIONS[1][1]})`);
  }, { timeout: 600000, tags: ['2014397', 'level2', 'dock'] });

  test('2014397-切换任务栏到右侧后图标标签展示正常', async ({ system }) => {
    console.log('步骤4：把任务栏位置切换到右侧');
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${POSITIONS[2][0]}`);
    await sleep(4000);
    const data = await waitItemCount(system, 1);
    assert.assertTrue(data !== null, '步骤4 应能读取任务栏应用区域');
    verifyLayout(data, `步骤4(${POSITIONS[2][1]})`);
  }, { timeout: 600000, tags: ['2014397', 'level2', 'dock'] });

  afterAll(async ({ system }) => {
    console.log('清理：关闭浏览器并恢复任务栏原始配置');
    await run(system, 'killall browser 2>/dev/null || true');
    await sleep(2000);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${originalPosition || 'bottom'}`);
    await sleep(1500);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v ${originalSplit || 'false'}`);
    await run(system, 'rm -f /tmp/2014397_p*.html /tmp/2014397_browser.log');
    console.log('清理完成');
  });
});
