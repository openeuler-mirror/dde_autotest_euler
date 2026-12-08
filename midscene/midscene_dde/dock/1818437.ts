/**
 * 用例 PMSID: 1818437
 * 用例标题: 【任务栏】【快捷面板】【声音】快捷面板界面，音量图标显示
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1818437
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/快捷面板/声音
 */

describe('1818437-【任务栏】【快捷面板】【声音】快捷面板界面，音量图标显示', () => {
  let pasi73Env;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1818437-【任务栏】【快捷面板】【声音】快捷面板界面，音量图标显示', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1818437: 【任务栏】【快捷面板】【声音】快捷面板界面，音量图标显示');

    // 步骤 1: 点击声音&快捷面板组合键，调节音量，查看音量图标显示
    const caseDir = process.env.TESTCASE_DIR;
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await uos.showDesktop();
    await device.pressKey('Escape');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiWaitFor('快捷操作面板已显示', { timeout: 10000 });
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const located = await agent.aiLocate('任务栏托盘区域的声音插件图标', { deepThink: true });
    assert.assertTrue(!!located && !!located.center, '应能定位任务栏声音插件图标');
    const iconX = located.center[0];
    const iconY = located.center[1];
    const iconHashAt = async (volume) => {
      await system.exec(`DISPLAY=:0 pactl set-sink-volume @DEFAULT_SINK@ ${volume}%`);
      await system.exec('DISPLAY=:0 xdotool mousemove 960 300');
      await sleep(700);
      const out = await system.exec(`DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size 1920x1080 -i :0 -frames:v 1 /tmp/midscene_pasi73_1818437_vol.png && DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_pasi73_1818437_vol.png -vf "crop=28:24:${iconX - 14}:${iconY - 12}" -f md5 - 2>/dev/null`);
      return (out.stdout || '').trim();
    };
    const hashes = [];
    for (const volume of [0, 25, 50, 75, 100]) hashes.push(await iconHashAt(volume));
    // 期望 1: 根据音量大小，音量图标分级显示，最大为4级
    assert.assertTrue(new Set(hashes.slice(0, 4)).size === 4, '音量图标应随音量分级显示，最大为4级');
    assert.assertTrue(hashes[4] === hashes[3], '音量达到最大后图标应保持最高级别显示');

    console.log('用例 1818437 执行完毕');
  }, { timeout: 600000, tags: ['1818437', 'level3'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
