/**
 * 用例 PMSID: 1703707
 * 用例标题: 【任务栏】【插件区域】注销或重启登录后，任务栏各插件加载过程和效果显示正常
 * 生成时间: 2026-11-03 14:45:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：插件项勾选/加载用 Dock1 plugins() + setItemOnDock（与控制中心插件区域同源），注销/重启登录后要求 60 秒
// 内全部勾选且数量与基线一致；"可正常操作"以悬停提示（paneltooltip 窗口映射）+ 点击时间日期弹日历验证；注销走
// Ctrl+Alt+Delete 电源菜单、重启走 systemctl reboot；两流程拆成两个 test，避免单 test 超 10 分钟门禁。
// 悬停用的网络图标不再用 AI 定位：托盘图标只有 16px 且排列顺序每次会话都不同，实测 AI 会把"网络图标"指到亮度
// 图标上（坐标处气泡文字为 eDP: 100%），导致误报"该插件不可操作"；改为"取消/恢复勾选 + 整行像素差值"确定性定位，
// 并连测两轮要求结果一致（同时排除时间日期跳分钟的干扰）。

describe('1703707-【任务栏】【插件区域】注销或重启登录后，任务栏各插件加载过程和效果显示正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 截图坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  let originVisible = []; // 进入用例前的插件勾选状态（itemKey 列表），用于收尾还原
  let baselineKeys = [];  // 插件区域全部插件项的 itemKey 基线

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // 托盘音量图标的描述（插件区域图标很小，定位提示词要带相对位置；音量不在 plugins() 列表里，只能用 AI 定位）
  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  // 像素差值法定位用的临时整行灰度图（afterAll 里删除）
  const RAW_ROW_A = '/tmp/midscene-1703707-a.raw';
  const RAW_ROW_B = '/tmp/midscene-1703707-b.raw';

  // ── 工具函数：读取插件区域插件列表（名称/显示名/itemKey/显示名/是否勾选）──
  const readPlugins = async (system) => {
    const result = await system.exec(`${dockCmd} plugins --json=short`);
    const text = (result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start === -1) {
      throw new Error(`读取插件区域插件列表失败: ${text}`);
    }
    const data = JSON.parse(text.slice(start)).data[0] || [];
    return data.map((item) => ({
      name: item[0],
      display: item[1],
      itemKey: item[2],
      settingKey: item[3],
      visible: item[5],
    }));
  };

  // ── 工具函数：勾选/取消勾选某个插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${dockCmd} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
  };

  // ── 工具函数：托盘提示气泡是否可见（`dde-shell/paneltooltip` 隐藏时 10x10，可见时恢复正常尺寸）──
  const isTooltipVisible = async (system) => {
    const result = await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/paneltooltip"');
    const lines = String(result.stdout || '').split('\n').filter(Boolean);
    return lines.some((line) => {
      const matched = line.match(/(\d+)x(\d+)\+/);
      return !!matched && parseInt(matched[1], 10) > 10 && parseInt(matched[2], 10) > 10;
    });
  };

  // ── 工具函数：读取任务栏几何（Dock1 geometry 属性，形如 "(iiii) 0 1031 1920 49"）──
  const readDockGeometry = async (system) => {
    const result = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const text = String(result.stdout || '').trim();
    const matched = text.match(/\(iiii\)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    assertTrue(!!matched, `读取任务栏几何失败（输出: ${text}）`);
    return {
      x: parseInt(matched[1], 10),
      y: parseInt(matched[2], 10),
      w: parseInt(matched[3], 10),
      h: parseInt(matched[4], 10),
    };
  };

  // ── 工具函数：抓任务栏整行灰度像素（先把鼠标挪开，避免提示气泡/悬停底色进入截图）──
  const captureDockRow = async (system, geom, file) => {
    await system.exec('xdotool mousemove 960 200');
    await sleep(500);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${file}`);
  };

  // ── 工具函数：一轮"抓图 → 取消勾选该插件 → 抓图 → 恢复勾选"，返回变化区域最右列 ──
  // 取消勾选后：目标图标消失、其左侧图标整体右移、其右侧图标（含时间日期）不动，
  // 所以最右变化列一定是目标图标自身的右边缘。
  const measurePluginRightEdge = async (system, target, geom, rowA, rowB) => {
    await captureDockRow(system, geom, rowA);
    await setPluginVisible(system, target, false);
    await sleep(1600);
    await captureDockRow(system, geom, rowB);
    await setPluginVisible(system, target, true);
    const py = `W=${geom.w};H=${geom.h};a=open('${rowA}','rb').read();b=open('${rowB}','rb').read();cols=[sum(abs(a[y*W+x]-b[y*W+x]) for y in range(H)) for x in range(W)];mx=max(cols);ch=[x for x in range(W) if cols[x]>max(60,mx*0.25)];print(ch[-1] if ch else -1)`;
    const result = await system.exec(`python3 -c "${py}"`);
    return parseInt(String(result.stdout || '-1').trim(), 10);
  };

  // ── 工具函数：像素差值法定位插件图标（不依赖 AI，与图标排列顺序无关）──
  // 连做两轮并要求两次右边缘一致：既自校验稳定性，也能排除"时间日期刚好跳分钟"被当成变化列。
  const locatePluginIconByToggle = async (system, itemName, display, stage) => {
    const geom = await readDockGeometry(system);
    const items = await readPlugins(system);
    const target = items.filter((item) => item.name === itemName)[0];
    assertTrue(!!target, `${stage}：插件区域找不到${display}插件（name=${itemName}）`);
    assertTrue(target.visible, `${stage}：${display}插件未驻留任务栏，无法定位图标`);
    let lastEdge = -1;
    for (let round = 0; round < 3; round += 1) {
      const edge = await measurePluginRightEdge(system, target, geom, RAW_ROW_A, RAW_ROW_B);
      assertTrue(edge > 0, `${stage}：像素差值法定位${display}图标失败（取消/恢复勾选前后任务栏画面无变化）`);
      // 恢复勾选后等图标重新渲染，并校验插件确实回到勾选状态
      let visible = false;
      for (let i = 0; i < 10 && !visible; i += 1) {
        await sleep(600);
        const now = await readPlugins(system);
        const item = now.filter((it) => it.name === itemName)[0];
        visible = !!item && item.visible;
      }
      assertTrue(visible, `${stage}：定位${display}图标后恢复插件勾选失败`);
      await sleep(1200); // 等图标重新布局稳定，再进行下一轮或悬停
      if (lastEdge > 0 && Math.abs(edge - lastEdge) <= 3) {
        const centerX = Math.round((edge + lastEdge) / 2) - 6;
        console.log(`  - ${stage}：${display}图标定位（像素差值法）：两轮右边缘 ${lastEdge}/${edge} 一致，图标中心 x=${centerX}`);
        return [centerX, geom.y + Math.floor(geom.h / 2)];
      }
      if (lastEdge > 0) {
        console.log(`  - ${stage}：${display}图标两次定位不一致（${lastEdge} / ${edge}），重测一次`);
      }
      lastEdge = edge;
    }
    throw new Error(`${stage}：像素差值法定位${display}图标不稳定（连续 3 轮右边缘不一致，最后 ${lastEdge}）`);
  };

  // ── 工具函数：在坐标上悬停并轮询提示气泡 ──
  // 先离开再进入并做 1px 抖动，确保 Qt 收到真实的 enter/motion 事件；每次悬停轮询 3 秒，失败换相邻坐标。
  const hoverPointForTooltip = async (system, point, label) => {
    const offsets = [0, 2, -2, 4, -4];
    for (let i = 0; i < offsets.length; i += 1) {
      const x = point[0] + offsets[i];
      await system.exec(`xdotool mousemove ${x - 40} ${point[1] - 30}`);
      await sleep(150);
      await system.exec(`xdotool mousemove ${x} ${point[1]}`);
      await sleep(120);
      await system.exec(`xdotool mousemove ${x + 1} ${point[1]}`);
      for (let t = 0; t < 10; t += 1) {
        await sleep(300);
        if (await isTooltipVisible(system)) {
          console.log(`  - 鼠标已停在${label}（${x}, ${point[1]}），提示气泡已出现`);
          return true;
        }
      }
      console.log(`  - 在${label}候选坐标 (${x}, ${point[1]}) 悬停 3 秒未出现气泡，换相邻坐标重试`);
    }
    return false;
  };

  // ── 工具函数：悬停音量图标验证可操作（音量不在 plugins() 列表里，只能用 AI 定位，再加抖动轮询兜底）──
  const hoverVolumeIcon = async (agent, system, stage) => {
    const point = await net.locatePointOnScreen(agent, { system }, VOLUME_ICON_PROMPT, 3);
    let shown = false;
    if (point) {
      shown = await hoverPointForTooltip(system, point, '音量图标');
    } else {
      console.log('  - AI 定位不到音量图标');
    }
    if (!shown) {
      console.log('  - 音量图标坐标悬停未出现气泡，改用 AI hover 兜底');
      try {
        await agent.aiHover(VOLUME_ICON_PROMPT, { deepThink: true });
      } catch (error) {
        console.log(`  - AI hover 失败: ${String(error.message || error).split('\n')[0]}`);
      }
      for (let t = 0; t < 10 && !shown; t += 1) {
        await sleep(300);
        shown = await isTooltipVisible(system);
      }
    }
    assertTrue(shown, `${stage}：定位/悬停音量图标失败（AI 定位坐标 ${point ? point.join(',') : '无'}，提示气泡未出现）`);
  };

  // ── 工具函数：悬停网络图标验证可操作（差值法定位，最多重新定位一次）──
  const hoverNetworkIcon = async (system, stage) => {
    let point = null;
    let shown = false;
    for (let attempt = 0; attempt < 2 && !shown; attempt += 1) {
      point = await locatePluginIconByToggle(system, 'network', '网络', stage);
      shown = await hoverPointForTooltip(system, point, '网络图标');
      if (!shown) {
        console.log(`  - ${stage}：第 ${attempt + 1} 次定位（${point[0]}, ${point[1]}）悬停未出现气泡，重新定位`);
      }
    }
    assertTrue(shown, `${stage}：定位/悬停网络图标失败（像素差值法坐标 ${point ? point.join(',') : '无'}，提示气泡未出现）`);
  };

  // ── 工具函数：等待插件区域加载完成（60 秒内全部插件项恢复勾选状态）──
  const waitPluginAreaLoaded = async (system, stage) => {
    const deadline = Date.now() + 60000;
    let last = [];
    while (Date.now() < deadline) {
      try {
        last = await readPlugins(system);
        if (last.length === baselineKeys.length && last.every((item) => item.visible)) {
          console.log(`  - ${stage}：${last.length} 个插件项在 60 秒内全部加载完成`);
          return last;
        }
      } catch (e) {
        // 桌面会话刚恢复时 D-Bus 服务可能尚未就绪，继续等待
      }
      await sleep(3000);
    }
    const missing = last.filter((item) => !item.visible).map((item) => item.display);
    throw new Error(`${stage}：插件区域未在 60 秒内完成加载，未加载插件: ${missing.join('、') || '未知'}`);
  };

  // ── 工具函数：等待登录界面并登录，随后等待桌面与任务栏就绪 ──
  const loginDesktop = async (agent, device, passWord, stage) => {
    // 注销/重启后固定等待，避免截屏纯黑导致识别失败
    await sleep(15000);
    let needLogin = false;
    for (let i = 0; i < 6; i++) {
      needLogin = await agent.aiBoolean('当前屏幕为登录界面（显示用户头像和"请输入密码"输入框）', { deepThink: true });
      if (needLogin) {
        break;
      }
      await sleep(5000);
    }
    if (!needLogin) {
      console.log(`  - ${stage}：未检测到登录界面，按已自动登录处理`);
    } else {
      try {
        await agent.aiTap('登录界面的"请输入密码"输入框', { deepThink: true });
      } catch (e) {
        // 输入框可能已聚焦，忽略点击失败
      }
      await device.typeAscii(passWord);
      await device.pressKey('Enter');
    }
    await sleep(15000);
    // 首次登录可能弹出欢迎引导窗口，关闭后继续
    const hasWelcome = await agent.aiBoolean('屏幕显示首次登录的欢迎引导窗口', { deepThink: true });
    if (hasWelcome) {
      try {
        await agent.aiTap('欢迎窗口的关闭按钮', { deepThink: true });
      } catch (e) {
        // 忽略
      }
    }
    await agent.aiWaitFor('系统桌面已显示，底部任务栏正常显示', { timeoutMs: 90000 });
  };

  // ── 工具函数：校验插件区域加载效果与可操作性 ──
  const verifyPluginArea = async (agent, device, system, stage) => {
    // 1) 结构层：插件项数量与注销前基线一致，且全部处于勾选（已加载）状态
    const items = await readPlugins(system);
    assertEqual(items.length, baselineKeys.length, `${stage}：插件区域插件项数量与注销前不一致`);
    const unloaded = [];
    for (const item of items) {
      if (!item.visible || baselineKeys.indexOf(item.itemKey) === -1) {
        unloaded.push(`${item.display}(${item.itemKey})`);
      }
    }
    assertTrue(unloaded.length === 0, `${stage}：以下插件未正常加载到任务栏: ${unloaded.join('、')}`);
    console.log(`  - ${stage}：${items.length} 个插件项全部加载`);

    // 2) 进程与窗口层：任务栏进程/窗口正常存在
    const shellAlive = await system.exec('pgrep -f "dde-shell -C DDE" | head -1');
    assertTrue(String(shellAlive.stdout || '').trim().length > 0, `${stage}：dde-shell 进程未运行，任务栏未正常加载`);
    const dockWin = await system.exec('xdotool search --name org.deepin.ds.dock 2>/dev/null | wc -l');
    assertTrue(parseInt(String(dockWin.stdout || '0').trim(), 10) > 0, `${stage}：未找到任务栏窗口，任务栏未正常显示`);
    console.log(`  - ${stage}：dde-shell 进程与任务栏窗口正常`);

    // 3) 视觉层：插件图标渲染正常
    //    不对图标间距做空间判断（任务栏图标本就均匀留白，AI 会把正常间距误判成"空白缺口"）；
    //    也不写死具体图标（蓝牙/电池等依赖硬件，无该硬件的机型不渲染）
    await sleep(3000);
    const visualPrompt = '任务栏右侧的插件区域中，插件图标都已正常渲染：每个图标清晰可辨，没有残缺/被裁剪的图标，也没有空白方块或"加载中"占位，同时图标数量明显多于系统默认的少量图标';
    let visualPassed = false;
    for (let i = 0; i < 2 && !visualPassed; i++) {
      try {
        await agent.aiAssert(visualPrompt, { deepThink: true });
        visualPassed = true;
      } catch (e) {
        if (i === 1) {
          throw e;
        }
        console.log('  - 插件区域视觉断言首次未通过，3 秒后重试一次');
        await sleep(3000);
      }
    }
    console.log('  - 插件区域视觉断言通过');

    // 4) 可操作：悬停音量、网络图标出现提示气泡
    //    网络图标用"取消/恢复勾选 + 整行像素差值"定位：AI 定位 16px 托盘图标会指错（实测指到了亮度图标）
    await hoverVolumeIcon(agent, system, stage);
    await system.exec('xdotool mousemove 960 200');
    await sleep(800);
    await hoverNetworkIcon(system, stage);
    await system.exec('xdotool mousemove 960 200');
    await sleep(800);
    console.log('  - 音量、网络插件悬停提示气泡正常');

    // 5) 可操作：点击时间日期弹出日历浮窗
    await agent.aiTap('任务栏最右侧的时间日期显示区域', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('任务栏上方弹出了当月日历浮窗（可以看到日期数字网格和"打开日历"入口）', { deepThink: true });
    await device.pressKey('Escape');
    await sleep(1000);
    console.log('  - 时间日期插件可正常打开日历浮窗');
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    baselineKeys = items.map((item) => item.itemKey);
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个`);
    // 前置条件：勾选所有插件项驻留到任务栏插件区域
    for (const item of items) {
      if (!item.visible) {
        await setPluginVisible(system, item, true);
      }
    }
    await sleep(3000);
    const after = await readPlugins(system);
    const unloaded = after.filter((item) => !item.visible);
    if (unloaded.length > 0) {
      throw new Error(`前置条件准备失败，以下插件未能勾选: ${unloaded.map((item) => item.display).join('、')}`);
    }
    console.log(`  - 前置条件已满足：${after.length} 个插件项全部勾选驻留到任务栏`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  // ── 步骤 1：注销系统后重新登录，校验插件区域加载与可操作性 ──
  test('1703707-【任务栏】【插件区域】注销登录后，任务栏各插件加载过程和效果显示正常', async ({ device, agent, system, env }) => {
    const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    console.log('========== 用例执行开始（注销登录） ==========');

    // ── 步骤 1/2：注销系统后重新登录到桌面 ──
    console.log('[步骤 1/2] 注销系统后重新登录到桌面');
    await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
    await sleep(2000);
    await agent.aiTap('电源菜单最右侧的"注销"按钮', { deepThink: true });
    const isBlocked = await agent.aiBoolean('屏幕提示"以下程序阻止注销"', { deepThink: true });
    if (isBlocked) {
      await sleep(1000);
      await agent.aiTap('电源菜单最右侧的"注销"按钮', { deepThink: true });
    }
    await loginDesktop(agent, device, passWord, '注销后');
    console.log('  - 已重新登录到桌面');

    // ── 步骤 2/2：校验注销登录后插件区域的加载与操作 ──
    console.log('[步骤 2/2] 校验注销登录后插件区域的加载与操作');
    await waitPluginAreaLoaded(system, '注销登录后');
    await verifyPluginArea(agent, device, system, '注销登录后');
    console.log('  - 注销登录后插件区域校验通过');
    console.log('========== 用例执行结束（注销登录） ==========');
  }, { timeout: 600000, tags: ['1703707', 'level3', 'remote'] });

  // ── 步骤 2：重启电脑后重新登录，校验插件区域加载与可操作性 ──
  test('1703707-【任务栏】【插件区域】重启登录后，任务栏各插件加载过程和效果显示正常', async ({ device, agent, system, env }) => {
    const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    console.log('========== 用例执行开始（重启登录） ==========');

    // ── 步骤 1/2：重启电脑后重新登录到桌面 ──
    console.log('[步骤 1/2] 重启电脑后重新登录到桌面');
    await system.exec(`echo ${passWord} | sudo -S systemctl reboot`);
    let serviceBack = false;
    for (let i = 0; i < 60; i++) {
      await sleep(5000);
      try {
        await system.exec('echo ok', 8000);
        serviceBack = true;
        console.log(`  - 远端服务已随重启恢复（等待 ${(i + 1) * 5} 秒）`);
        break;
      } catch (e) {
        console.log(`  - 系统重启中...（已等待 ${(i + 1) * 5} 秒）`);
      }
    }
    assertTrue(serviceBack, '重启后远端服务未在 300 秒内恢复');
    await sleep(10000);
    await loginDesktop(agent, device, passWord, '重启后');
    console.log('  - 已重新登录到桌面');

    // ── 步骤 2/2：校验重启登录后插件区域的加载与操作 ──
    console.log('[步骤 2/2] 校验重启登录后插件区域的加载与操作');
    await waitPluginAreaLoaded(system, '重启登录后');
    await verifyPluginArea(agent, device, system, '重启登录后');
    console.log('  - 重启登录后插件区域校验通过');
    console.log('========== 用例执行结束（重启登录） ==========');
  }, { timeout: 600000, tags: ['1703707', 'level3', 'remote'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 还原插件区域勾选状态，避免污染环境
    try {
      const items = await readPlugins(system);
      for (const item of items) {
        const want = originVisible.indexOf(item.itemKey) !== -1;
        if (item.visible !== want) {
          await setPluginVisible(system, item, want);
        }
      }
      await sleep(2000);
      const restored = await readPlugins(system);
      const restoredVisible = restored.filter((item) => item.visible).map((item) => item.itemKey).sort();
      const wantVisible = originVisible.slice().sort();
      console.log(`  - 已还原插件区域勾选状态：${restoredVisible.length} 个插件项处于勾选`);
      assertTrue(JSON.stringify(restoredVisible) === JSON.stringify(wantVisible),
        `插件区域勾选状态未还原：${restoredVisible.join(',')} ≠ ${wantVisible.join(',')}`);
    } catch (e) {
      console.log(`  - 还原插件区域勾选状态失败：${e.message}`);
    }
    // 关闭残留弹窗，回到桌面，清理定位用的临时文件
    try {
      await system.exec('xdotool key Escape');
      await system.exec('xdotool mousemove 960 200');
      await system.exec(`rm -f ${RAW_ROW_A} ${RAW_ROW_B}`);
    } catch (e) {
      console.log(`  - 关闭残留弹窗失败：${e.message}`);
    }
    console.log('========== afterAll 结束 ==========');
  });
});
