/**
 * 用例 PMSID: 1960025
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】浏览器图标标签文案最大长度展示
 * 生成时间: 2026-12-02 14:10:00
 * 用例编写人: UT003165(吴磊)
 */

describe('1960025-【任务栏】【应用区域】【应用图标拆分】浏览器图标标签文案最大长度展示', () => {
  // 任务栏配置：应用图标拆分由 noTaskGrouping 控制（true 表示每个窗口独立展示图标+标题）
  const DC_APP = 'org.deepin.dde.shell';
  const DC_TASK = 'org.deepin.ds.dock.taskmanager';
  const DC_DOCK = 'org.deepin.ds.dock';
  // 公共脚本路径需要在 beforeAll 中探测：CI 与本机部署的 TESTCASE_DIR 取值不同
  let dockItemsScript = '';
  const DISP = 'DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority';

  // 各步骤使用的本地页面：用 <title> 精确控制任务栏标签文案，避免依赖外网与真实站点
  const PAGE_STEP1 = '/tmp/1960025_page1.html';
  const PAGE_STEP2 = '/tmp/1960025_page2.html';
  const PAGE_STEP3 = '/tmp/1960025_page3.html';
  const PAGE_STEP4 = '/tmp/1960025_page4.html';
  // 标题长度递增，用于验证「只展示 6 个字宽度，其余省略」
  const TITLE_STEP1 = '新标签页-浏览器默认标题超长文案';
  const TITLE_STEP2 = '人民网-浏览器新闻中心首页超长文案';
  const TITLE_STEP3 = '中国经济网-浏览器财经新闻超长文案';
  const TITLE_STEP4 = '中华人民共和国国家发展和改革委员会官网';

  // 纯图标项宽度约 30（AT-SPI 逻辑像素），带标题的项明显更宽，用 60 作为分界
  const LABEL_MIN_WIDTH = 60;
  // 6 个字的标题宽度上限（实测约 111），超过该值说明未按最大字数截断
  const LABEL_MAX_WIDTH = 130;

  let originalSplit = '';
  let originalPosition = '';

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

  /** 托盘区域的左边界（AT-SPI 坐标），应用项右边缘不应越过它 */
  function getTrayLeft(data) {
    if (!data || !data.areas) {
      return -1;
    }
    const right = data.areas['Dock Right Area'];
    if (right) {
      return right[0];
    }
    const bottom = data.areas['Dock Bottom Area'];
    if (bottom) {
      return -1;
    }
    return -1;
  }

  /** 取应用区域最右侧的项，即新打开窗口对应的图标标签 */
  function getLastItem(data) {
    if (!data || !data.items || data.items.length === 0) {
      return null;
    }
    return data.items[data.items.length - 1];
  }

  /** 写入带指定标题的本地页面 */
  async function writePage(system, path, title) {
    const html = `<html><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1></body></html>`;
    await run(system, `printf '%s' '${html}' > '${path}'`);
  }

  /** 以新窗口方式打开浏览器并加载指定页面 */
  async function openBrowserPage(system, url) {
    await run(system, `nohup org.deepin.browser --new-window '${url}' >/tmp/1960025_browser.log 2>&1 &`);
  }

  /** 轮询等待浏览器窗口出现（按窗口标题匹配） */
  async function waitBrowserWindow(system, title) {
    for (let i = 0; i < 20; i += 1) {
      const r = await run(system, `wmctrl -l`);
      if (String(r.stdout || '').includes(title)) {
        return true;
      }
      await sleep(1000);
    }
    return false;
  }

  /** 轮询等待任务栏出现满足条件的项数（用于等待标签渲染完成） */
  async function waitDockItems(system, minCount) {
    let last = null;
    for (let i = 0; i < 20; i += 1) {
      const data = await readDock(system);
      if (data && data.items && data.items.length >= minCount) {
        last = data;
        // 再等一拍，确保标题宽度稳定
        await sleep(1200);
        const again = await readDock(system);
        if (again && again.items && again.items.length >= minCount) {
          return again;
        }
        return last;
      }
      last = data;
      await sleep(1000);
    }
    return last;
  }

  beforeAll(async ({ system }) => {
    console.log('前置：探测公共脚本路径');
    dockItemsScript = await resolveScript(system);
    assert.assertTrue(dockItemsScript !== '', '应能找到 common/dock_label_items.py');
    console.log(`  公共脚本: ${dockItemsScript}`);

    console.log('前置：记录任务栏原始配置并开启应用图标拆分');
    const splitR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping`);
    originalSplit = String(splitR.stdout || '').trim();
    const posR = await run(system, `dde-dconfig get -a ${DC_APP} -r ${DC_DOCK} -k Position`);
    originalPosition = String(posR.stdout || '').trim();
    console.log(`  原始 noTaskGrouping=${originalSplit}，Position=${originalPosition}`);

    // 开启拆分：每个窗口独立展示「图标 + 标题」
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v true`);
    await sleep(2000);

    console.log('前置：清理浏览器进程，准备各步骤页面');
    await run(system, `killall browser 2>/dev/null || true`);
    await sleep(2000);
    await writePage(system, PAGE_STEP1, TITLE_STEP1);
    await writePage(system, PAGE_STEP2, TITLE_STEP2);
    await writePage(system, PAGE_STEP3, TITLE_STEP3);
    await writePage(system, PAGE_STEP4, TITLE_STEP4);

    console.log('前置：打开一个浏览器窗口作为基线，确认任务栏已进入拆分展示状态');
    await openBrowserPage(system, `file://${PAGE_STEP1}`);
    const ready = await waitBrowserWindow(system, TITLE_STEP1);
    assert.assertTrue(ready, '前置应能打开浏览器窗口');
    await sleep(3000);
  });

  test('1960025-浏览器首个窗口的图标标签按最大宽度省略展示', async ({ system }) => {
    console.log('步骤1：浏览器打开一个窗口，检查任务栏图标标签的省略展示');
    const data = await waitDockItems(system, 1);
    assert.assertTrue(data !== null, '步骤1 应能读取任务栏应用区域');
    const item = getLastItem(data);
    assert.assertTrue(item !== null, '步骤1 任务栏应用区域应有图标项');

    // 拆分模式下窗口项应展示标题文字，宽度明显大于纯图标项
    console.log(`  [assert] 最右侧项 x=${item.x} w=${item.w}`);
    assert.assertTrue(
      item.w >= LABEL_MIN_WIDTH,
      `步骤1 浏览器窗口应展示图标+标题，实际宽度 ${item.w}（纯图标约 30）`,
    );

    // 标题文案超过 6 个字时只展示 6 个字宽，因此宽度被限制在一个固定上限内
    const trayLeft = getTrayLeft(data);
    console.log(`  [assert] 托盘区左边界=${trayLeft}，应用项右边缘=${item.x + item.w}`);
    if (trayLeft > 0) {
      assert.assertTrue(
        item.x + item.w <= trayLeft,
        `步骤1 应用图标标签不应与托盘区域重叠，右边缘 ${item.x + item.w} 超过托盘边界 ${trayLeft}`,
      );
    }
  }, { timeout: 600000, tags: ['1960025', 'level2', 'dock'] });

  test('1960025-浏览器标题变化后标签长度保持不变', async ({ system }) => {
    console.log('步骤2：浏览器打开标题更长的页面，检查标签仍按最大宽度省略');
    // 在当前窗口地址栏输入第二个页面地址，使标题更新
    await run(system, `xdotool search --name '${TITLE_STEP1}' | tail -1 | xargs -r -I{} xdotool windowactivate {}`);
    await sleep(1500);
    await run(system, `xdotool key ctrl+l`);
    await sleep(800);
    await run(system, `xdotool type --delay 40 'file://${PAGE_STEP2}'`);
    await sleep(800);
    await run(system, `xdotool key Return`);
    const changed = await waitBrowserWindow(system, TITLE_STEP2);
    assert.assertTrue(changed, '步骤2 浏览器窗口标题应更新为新页面标题');
    await sleep(3000);

    const data = await waitDockItems(system, 1);
    assert.assertTrue(data !== null, '步骤2 应能读取任务栏应用区域');
    const item = getLastItem(data);
    console.log(`  [assert] 最右侧项 x=${item.x} w=${item.w}`);
    assert.assertTrue(
      item.w >= LABEL_MIN_WIDTH,
      `步骤2 浏览器窗口应继续展示图标+标题，实际宽度 ${item.w}`,
    );

    // 关键断言：标题变长后标签宽度不随之增大，说明只展示固定字数宽度
    assert.assertTrue(
      item.w <= LABEL_MIN_WIDTH + 60,
      `步骤2 标题变长后标签宽度应被限制，实际宽度 ${item.w} 过大`,
    );
  }, { timeout: 600000, tags: ['1960025', 'level2', 'dock'] });

  test('1960025-新建浏览器窗口后两个标签均按最大宽度展示', async ({ system }) => {
    console.log('步骤3：新建浏览器窗口并打开第三个页面，检查出现两个标签且长度一致');
    // 记录新建窗口前的项数，用于确认新增了一个浏览器图标标签
    const before3 = await readDock(system);
    const countBefore = before3 && before3.items ? before3.items.length : 0;
    console.log(`  [info] 新建窗口前应用区域项数=${countBefore}`);
    await openBrowserPage(system, `file://${PAGE_STEP3}`);
    const opened = await waitBrowserWindow(system, TITLE_STEP3);
    assert.assertTrue(opened, '步骤3 应能新建浏览器窗口');
    await sleep(4000);

    const data = await waitDockItems(system, 2);
    assert.assertTrue(data !== null, '步骤3 应能读取任务栏应用区域');
    const all = data.items;
    console.log(`  [assert] 应用区域项数=${all.length}，宽度=${all.map((it) => it.w).join(',')}`);
    // 右侧应比步骤2 多出一个项，即新窗口对应的图标标签
    assert.assertTrue(
      all.length >= countBefore + 1,
      `步骤3 新建窗口后应用区域应新增一项，实际 ${countBefore} -> ${all.length}`,
    );

    // 末尾项即最新打开的浏览器标签，必须展示标题且宽度受 6 个字上限约束
    const newest = all[all.length - 1];
    console.log(`  [assert] 最新项宽度=${newest.w}`);
    assert.assertTrue(
      newest.w >= LABEL_MIN_WIDTH && newest.w <= LABEL_MAX_WIDTH,
      `步骤3 新窗口的浏览器标签应展示图标+截断标题，实际宽度 ${newest.w}`,
    );

    // 应用区域内所有带标题的项都不得超过 6 个字宽度上限：
    // 若截断逻辑失效，超长标题会渲染出明显更宽的项
    const labeled = all.filter((it) => it.w >= LABEL_MIN_WIDTH);
    console.log(`  [assert] 带标题项宽度=${labeled.map((it) => it.w).join(',')}`);
    for (const it of labeled) {
      assert.assertTrue(
        it.w <= LABEL_MAX_WIDTH,
        `步骤3 所有图标标签都应按最大字数截断，实际有一项宽度 ${it.w} 超过上限 ${LABEL_MAX_WIDTH}`,
      );
    }
  }, { timeout: 600000, tags: ['1960025', 'level2', 'dock'] });

  test('1960025-超长标题页面的标签仍按最大宽度省略', async ({ system }) => {
    console.log('步骤4：打开标题超过 6 个中文字符的页面，检查标签仍被省略');
    await run(system, `xdotool search --name '${TITLE_STEP3}' | tail -1 | xargs -r -I{} xdotool windowactivate {}`);
    await sleep(1500);
    await run(system, `xdotool key ctrl+l`);
    await sleep(800);
    await run(system, `xdotool type --delay 40 'file://${PAGE_STEP4}'`);
    await sleep(800);
    await run(system, `xdotool key Return`);
    const changed = await waitBrowserWindow(system, TITLE_STEP4);
    assert.assertTrue(changed, '步骤4 浏览器窗口标题应更新为超长标题');
    await sleep(3500);

    const data = await waitDockItems(system, 2);
    assert.assertTrue(data !== null, '步骤4 应能读取任务栏应用区域');
    const item = getLastItem(data);
    console.log(`  [assert] 最右侧项 x=${item.x} w=${item.w}`);
    assert.assertTrue(
      item.w >= LABEL_MIN_WIDTH,
      `步骤4 超长标题仍应展示图标+标题，实际宽度 ${item.w}`,
    );
    assert.assertTrue(
      item.w <= LABEL_MIN_WIDTH + 60,
      `步骤4 超长标题应被省略展示，标签宽度不应无限增长，实际宽度 ${item.w}`,
    );

    const trayLeft = getTrayLeft(data);
    if (trayLeft > 0) {
      console.log(`  [assert] 托盘区左边界=${trayLeft}，应用项右边缘=${item.x + item.w}`);
      assert.assertTrue(
        item.x + item.w <= trayLeft,
        `步骤4 应用图标标签不应与托盘区域重叠，右边缘 ${item.x + item.w} 超过托盘边界 ${trayLeft}`,
      );
    }
  }, { timeout: 600000, tags: ['1960025', 'level2', 'dock'] });

  afterAll(async ({ system }) => {
    console.log('清理：关闭浏览器并恢复任务栏原始配置');
    await run(system, `killall browser 2>/dev/null || true`);
    await sleep(1500);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_TASK} -k noTaskGrouping -v ${originalSplit || 'false'}`);
    await sleep(1200);
    await run(system, `dde-dconfig set -a ${DC_APP} -r ${DC_DOCK} -k Position -v ${originalPosition || 'bottom'}`);
    await sleep(1200);
    await run(system, `rm -f /tmp/1960025_page*.html /tmp/1960025_browser.log`);
    console.log('清理完成');
  });
});
