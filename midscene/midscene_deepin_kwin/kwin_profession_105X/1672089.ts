/**
 * 用例 PMSID: 1672089
 * 用例标题: 【bug191085转】删除工作区-存在【总在可见工作区】窗口
 * 生成时间: 2026-09-10
 * 用例编写人: UT004667（高帅帅）
 */
describe('1672089-删除工作区-存在总在可见工作区窗口', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672089-删除工作区-存在总在可见工作区窗口', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // 辅助：动态获取当前屏幕分辨率（供 ffmpeg 截图，跨分辨率可移植）
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图（证据留存，分辨率自适应）
    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    // 当前工作区数量（wmctrl -d 行数，确定性权威）
    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // 当前工作区索引（wmctrl -d 带 * 的行首列，0 起）
    const currentWorkspaceIndex = async () => {
      const r = await system.exec('wmctrl -d');
      const line = r.stdout.split('\n').find((l) => l.includes('*'));
      if (!line) return -1;
      return parseInt(line.trim().split(/\s+/)[0], 10);
    };

    // 判断是否处于多任务视图（qdbus activeEffects 含 multitaskview，确定性）
    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

    // 确定性进入多任务视图：Esc 清残留 + xdotool Super+S，qdbus 确认（最多重试4次）
    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers Escape');
        await sleep(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await sleep(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error('前置条件失败：未能进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    };

    // 动态等待工作区数量变为期望值（删除工作区生效需要时间；超时抛错）
    const waitWorkspaceCount = async (expected, desc, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const c = await workspaceCount();
        if (c === expected) return c;
        await sleep(800);
      }
      throw new Error(`${desc}：工作区数量未达到期望值 ${expected}，实际=${await workspaceCount()}`);
    };

    // wmctrl -l 解析窗口：{id, desktop, title}；【总在可见工作区】(sticky) 的窗口 desktop 显示为 -1
    const wmctrlWindows = async () => {
      const r = await system.exec('wmctrl -l');
      const wins = [];
      for (const line of r.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+\S+\s+(.+)$/);
        if (m) wins.push({ id: m[1], desktop: parseInt(m[2]), title: m[3] });
      }
      return wins;
    };

    // 按标题查找窗口
    const findWindow = async (title) => {
      const wins = await wmctrlWindows();
      return wins.find((w) => w.title.includes(title));
    };

    // 动态等待窗口出现（打开应用窗口渲染需要时间）
    const waitWindowTitle = async (title, desc, timeoutMs = 20000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const w = await findWindow(title);
        if (w) return w;
        await sleep(1000);
      }
      throw new Error(`${desc}：未检测到含「${title}」标题的窗口`);
    };

    // wmctrl -lG 获取窗口几何（含桌面号、x、y、宽、高）；sticky 窗口桌面号为 -1
    const windowGeometry = async (title) => {
      const r = await system.exec('wmctrl -lG');
      for (const line of r.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+\S+\s+(.+)$/);
        if (m && m[7].includes(title)) {
          return { id: m[1], desktop: parseInt(m[2]), x: parseInt(m[3]), y: parseInt(m[4]), w: parseInt(m[5]), h: parseInt(m[6]) };
        }
      }
      return null;
    };

    // 动态等待窗口几何变为满足条件（如桌面号切换为 -1，轮询代替硬等待）
    const waitGeometry = async (title, check, desc, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const g = await windowGeometry(title);
        if (g && check(g)) return g;
        await sleep(800);
      }
      const g = await windowGeometry(title);
      throw new Error(`${desc}：窗口几何未满足条件，当前=${JSON.stringify(g)}`);
    };

    // ===== 前置条件1：工作区数量调整为3个，当前工作区切到1号 =====
    console.log('前置条件1：工作区数量调整为3个，当前工作区切到1号');
    await system.exec('wmctrl -n 3');
    await waitWorkspaceCount(3, '前置条件1：工作区数量调整');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(1000);
    const wsIdx0 = await currentWorkspaceIndex();
    console.log(`前置条件1确认：当前工作区索引=${wsIdx0}（应为0，即第1个工作区）`);
    assertTrue(wsIdx0 === 0, `前置条件1失败：当前不在第1个工作区，实际索引=${wsIdx0}`);

    // ===== 前置条件2：当前工作区1打开终端、文管、浏览器窗口 =====
    console.log('前置条件2：当前工作区（第1个工作区）打开终端、文管、浏览器窗口');
    await uos.openApp("终端", 3000, 30000);
    await waitWindowTitle('终端', '前置条件2：终端窗口');
    await uos.openApp("文件管理器", 3000, 30000);
    await agent.aiWaitFor("文件管理器窗口显示在桌面");
    await waitWindowTitle('文件管理器', '前置条件2：文管（文件管理器）窗口');
    await uos.openApp("浏览器", 3000, 60000);
    await waitWindowTitle('浏览器', '前置条件2：浏览器窗口');
    await sleep(1500);
    await snap('/tmp/1672089_0_ws1_apps.png');

    // ===== 前置条件3：设置文管为【总在可见工作区】窗口 =====
    console.log('前置条件3：设置文管窗口为【总在可见工作区】');
    const fmWin = await findWindow('文件管理器');
    assertTrue(!!fmWin, '前置条件3失败：未找到文管（文件管理器）窗口');
    // 确定性设置 sticky（总在可见工作区），并验证 wmctrl 桌面号变为 -1
    // 说明：deepin KWin 下 wmctrl -b add,sticky 不会生效，需直接用 xprop 写 _NET_WM_DESKTOP=-1
    //      （与 dock/桌面 的桌面号 -1 一致，窗口可在所有工作区渲染）
    await system.exec(`xprop -id ${fmWin.id} -f _NET_WM_DESKTOP 32c -set _NET_WM_DESKTOP -1`);
    await waitGeometry('文件管理器', (g) => g.desktop === -1, '前置条件3：文管设置总在可见工作区');
    const fmSticky = await windowGeometry('文件管理器');
    console.log(`前置条件3确认：文管窗口 sticky 生效，wmctrl 桌面号=${fmSticky.desktop}（应为-1），几何=(${fmSticky.x},${fmSticky.y}) ${fmSticky.w}x${fmSticky.h}`);
    assertTrue(fmSticky.desktop === -1, `前置条件3失败：文管未设为总在可见工作区，桌面号=${fmSticky.desktop}`);
    await snap('/tmp/1672089_1_fm_sticky.png');

    // ===== 前置条件4：进入多任务视图 =====
    console.log('前置条件4：进入多任务视图界面');
    await enterMultitask();
    await snap('/tmp/1672089_2_mtv_before.png');
    await agent.aiWaitFor("多任务视图界面显示，顶部有一排工作区缩略图，中部显示终端、文件管理器、浏览器等应用窗口缩略图", { timeoutMs: 20000, checkIntervalMs: 1500 });

    // ===== 步骤1：选中工作区1，并操作删除工作区1 =====
    console.log('步骤1：删除当前工作区1，预期工作区数量由3变为2');
    await system.exec('xdotool key --clearmodifiers alt+minus');
    await waitWorkspaceCount(2, '步骤1：删除工作区1后工作区数量');
    const cntAfter1 = await workspaceCount();
    console.log(`步骤1：删除后工作区数量=${cntAfter1}（应为2）`);
    assertTrue(cntAfter1 === 2, `步骤1失败：删除工作区1后工作区数量应为2，实际=${cntAfter1}`);

    // 预期1：移动桌面过程中，没有出现文管窗口飞到屏幕左上角消失的情况
    // 确定性校验：文管窗口仍存在（sticky），几何未出现在左上角消失（坐标/尺寸正常）
    const fmAfter = await windowGeometry('文件管理器');
    console.log(`步骤1：删除后文管几何=(${fmAfter ? fmAfter.x : 'NA'},${fmAfter ? fmAfter.y : 'NA'}) ${fmAfter ? fmAfter.w : 'NA'}x${fmAfter ? fmAfter.h : 'NA'}`);
    assertTrue(!!fmAfter, '步骤1失败：删除工作区1后文管窗口消失');
    assertTrue(fmAfter.desktop === -1, `步骤1失败：文管应保持总在可见工作区，桌面号=${fmAfter.desktop}`);
    assertTrue(fmAfter.x >= 0 && fmAfter.y >= 0 && fmAfter.w > 100 && fmAfter.h > 100, `步骤1失败：文管窗口出现在屏幕左上角异常位置，几何=(${fmAfter.x},${fmAfter.y}) ${fmAfter.w}x${fmAfter.h}`);
    await snap('/tmp/1672089_3_after_del_ws1.png');
    await agent.aiWaitFor("多任务视图中文管（文件管理器）窗口缩略图正常显示，没有窗口飞到屏幕左上角消失", { timeoutMs: 20000, checkIntervalMs: 1500 });
    await agent.aiAssert("移动桌面过程中，没有出现文管窗口飞到屏幕左上角消失的情况，文管窗口仍正常显示");
    console.log('步骤1通过：工作区1被删除，文管窗口未飞到左上角消失');

    // ===== 步骤2：继续删除当前1号工作区（原2号工作区） =====
    console.log('步骤2：继续删除当前工作区（原工作区2，当前索引应为0），预期工作区数量由2变为1');
    const idxStep2 = await currentWorkspaceIndex();
    console.log(`步骤2：删除前当前工作区索引=${idxStep2}（应为0，即原工作区2）`);
    assertTrue(idxStep2 === 0, `步骤2失败：删除前当前工作区应索引0，实际=${idxStep2}`);
    await system.exec('xdotool key --clearmodifiers alt+minus');
    await waitWorkspaceCount(1, '步骤2：删除原工作区2后工作区数量');
    const cntAfter2 = await workspaceCount();
    console.log(`步骤2：删除后工作区数量=${cntAfter2}（应为1）`);
    assertTrue(cntAfter2 === 1, `步骤2失败：删除原工作区2后工作区数量应为1，实际=${cntAfter2}`);

    // 预期2：窗口缩略图排列显示正常（终端/文管/浏览器窗口仍在，sticky 文管保持）
    const fmFinal = await windowGeometry('文件管理器');
    console.log(`步骤2：删除后文管几何=(${fmFinal.x},${fmFinal.y}) ${fmFinal.w}x${fmFinal.h}，桌面号=${fmFinal.desktop}`);
    assertTrue(!!fmFinal, '步骤2失败：删除后文管窗口消失');
    assertTrue(fmFinal.desktop === -1, `步骤2失败：文管应保持总在可见桌面，桌面号=${fmFinal.desktop}`);
    assertTrue(fmFinal.w > 100 && fmFinal.h > 100, `步骤2失败：文管窗口异常，几何=${fmFinal.w}x${fmFinal.h}`);
    await waitWindowTitle('终端', '步骤2：终端窗口仍在');
    await waitWindowTitle('浏览器', '步骤2：浏览器窗口仍在');
    await snap('/tmp/1672089_4_after_del_ws2.png');
    await agent.aiAssert("多任务视图/桌面中终端、文管、浏览器窗口缩略图排列显示正常，没有错位或消失");
    console.log('步骤2通过：工作区被删除，窗口缩略图排列显示正常');

    // 退出多任务视图（环境收尾，不参与步骤判定）
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(1000);
    await snap('/tmp/1672089_5_final.png');

    console.log('1672089 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1672089', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll：清理测试套件');
    // 退出残留的多任务视图状态
    await system.exec('xdotool key --clearmodifiers Escape');
    await new Promise((resolve) => setTimeout(resolve, 500));
    // 关闭用例打开的应用窗口（终端/文件管理器/浏览器）
    await system.exec('killall deepin-terminal dde-file-manager deepin-browser 2>/dev/null || true');
    await system.exec('killall browser 2>/dev/null || true');
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾 wmctrl -n 3 并删除至1）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});
