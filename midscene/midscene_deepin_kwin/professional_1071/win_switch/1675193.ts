/**
 * 用例 PMSID: 1675193
 * 用例标题: 配置窗口标题栏的高度
 * 生成时间: 2026-09-14 15:42:00
 * 用例编写人: UT006415（孙忻心）
 */

describe('1675193-配置窗口标题栏的高度', () => {
  beforeAll(async ({ uos, agent, system, device }) => {
    // 清理上一轮可能残留的应用窗口
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-draw', 'dde-calendar', 'deepin-image-viewer',
      'deepin-album', 'deepin-music', 'dde-dconfig-editor'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    // 前置条件1：键入命令安装 dde-dconfig-editor（已安装则跳过）
    const dpkgCheck = await system.exec('dpkg -s dde-dconfig-editor >/dev/null 2>&1; echo $?');
    if ((dpkgCheck.stdout || '').trim() !== '0') {
      const systemPassword = process.env.TEST_PASSWORD || '';
      await system.exec(`echo '${systemPassword}' | sudo -S apt-get install -y dde-dconfig-editor >/dev/null 2>&1 || true`);
      const recheck = await system.exec('dpkg -s dde-dconfig-editor >/dev/null 2>&1; echo $?');
      assertFalse((recheck.stdout || '').trim() !== '0', 'dde-dconfig-editor 未安装且自动安装失败，请先手动执行 sudo apt install dde-dconfig-editor');
    }
    // 重置标题栏高度为默认值40，保证默认值断言的确定性
    await system.exec('dde-dconfig set -a org.kde.kwin.decoration -r org.kde.kwin.decoration.titlebar -k titlebarHeight -v 40 2>/dev/null || true');
    // 前置条件2：键入命令启动 dde-dconfig-editor（无独立桌面入口，直接启动二进制）
    await system.exec('setsid dde-dconfig-editor >/dev/null 2>&1 &');
    await agent.aiWaitFor('配置编辑器(dde-dconfig-editor)窗口已打开', {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1675193-配置窗口标题栏的高度', async ({ device, agent, uos, system }) => {
    // 步骤1：appid搜索栏中搜索"org.kde.kwin.decoration"
    await agent.aiTap('窗口左上角的搜索输入框');
    await device.typeText('org.kde.kwin.decoration', false);
    await new Promise(resolve => setTimeout(resolve, 1500));
    // 预期1：下侧有"org.kde.kwin.decoration"选项
    await agent.aiAssert('搜索结果列表中显示了org.kde.kwin.decoration选项');

    // 步骤2：选择配置ID: org.kde.kwin.decoration.titlebar，查看状态栏默认值
    await agent.aiTap('列表中的org.kde.kwin.decoration选项');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('配置列表中的org.kde.kwin.decoration.titlebar选项');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期2：状态栏默认高度值40
    await agent.aiAssert('标题栏高度配置项显示默认高度值为40');

    // 步骤3：在titlebarHeight中填写高度值(数值区间24~50)，此处填写最小值24
    // 先弹出一个使用kwin服务端装饰(标题栏由kwin绘制)的普通X11窗口，
    // 记录其标题栏帧上边距(_NET_FRAME_EXTENTS)，用于验证填写后高度实时生效
    await system.exec('setsid xmessage "test window" >/dev/null 2>&1 &');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const xmsgWidRes = await system.exec('xdotool search --class xmessage 2>/dev/null | head -1');
    const xmsgWid = (xmsgWidRes.stdout || '').trim();
    assertFalse(!xmsgWid, 'xmessage测试窗口启动失败，无法验证标题栏高度实时生效');
    const extRes = await system.exec(`xprop -id ${xmsgWid} _NET_FRAME_EXTENTS 2>/dev/null`);
    const extMatch = (extRes.stdout || '').match(/= ([0-9]+), ([0-9]+), ([0-9]+), ([0-9]+)/);
    const frameBefore = extMatch ? extMatch[3] : '';
    assertFalse(!frameBefore, `读取测试窗口标题栏帧上边距失败: ${(extRes.stdout || '').trim()}`);
    await agent.aiTap('标题栏高度设置(titlebarHeight)的数值输入框');
    // 清空原数值后填写24并回车提交
    for (let i = 0; i < 4; i++) {
      await device.pressKey('BackSpace');
    }
    await device.pressKey('LeftCtrl', 'A');
    await device.typeText('24', false);
    await device.pressKey('Enter');
    await new Promise(resolve => setTimeout(resolve, 2500));
    // 预期3：状态栏高度与填写数值一致，实时生效
    await agent.aiAssert('标题栏高度设置(titlebarHeight)的数值已变为24');
    // 程序化校验配置值与填写数值一致
    const valRes = await system.exec('dde-dconfig get -a org.kde.kwin.decoration -r org.kde.kwin.decoration.titlebar -k titlebarHeight 2>/dev/null');
    const val = (valRes.stdout || '').trim().replace(/"/g, '');
    assertFalse(val !== '24', `titlebarHeight配置值与填写数值不一致，实际值: ${val}`);
    // 实时生效校验：kwin装饰窗口的标题栏帧上边距应立即变化（默认40对应70，24对应42）
    let frameAfter = '';
    for (let t = 0; t < 10; t++) {
      const extRes2 = await system.exec(`xprop -id ${xmsgWid} _NET_FRAME_EXTENTS 2>/dev/null`);
      const extMatch2 = (extRes2.stdout || '').match(/= ([0-9]+), ([0-9]+), ([0-9]+), ([0-9]+)/);
      if (extMatch2) frameAfter = extMatch2[3];
      if (frameAfter && frameAfter !== frameBefore) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    assertFalse(!frameAfter || frameAfter === frameBefore,
      `填写24后测试窗口的标题栏帧上边距未实时变化(填写前:${frameBefore},填写后:${frameAfter || '未知'})，标题栏高度配置未实时生效`);
  }, { timeout: 600000, tags: ['1675193', 'level3', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ device, uos, agent, system }) => {
    // 释放按键并结束测试拉起的应用进程与测试窗口
    await device.releaseAllKeys();
    await system.exec('pkill -x xmessage 2>/dev/null || true');
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-draw', 'dde-calendar', 'deepin-image-viewer',
      'deepin-album', 'deepin-music', 'dde-dconfig-editor'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    // 恢复标题栏高度为默认值40
    await system.exec('dde-dconfig set -a org.kde.kwin.decoration -r org.kde.kwin.decoration.titlebar -k titlebarHeight -v 40 2>/dev/null || true');
  });
});
