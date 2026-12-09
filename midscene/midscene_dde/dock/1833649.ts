/**
 * 用例 PMSID: 1833649
 * 用例标题: 【任务栏】【托盘区域】【折叠区域】折叠图标展示
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1833649
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/折叠区域
 */

describe('1833649-【任务栏】【托盘区域】【折叠区域】折叠图标展示', () => {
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

  test('1833649-【任务栏】【托盘区域】【折叠区域】折叠图标展示', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1833649: 【任务栏】【托盘区域】【折叠区域】折叠图标展示');

    const foldPrompt = '任务栏托盘区域中圆圈内有>箭头的折叠图标（折叠/展开托盘按钮）';
    const assertFoldVisible = async () => {
      let lastReason = '';
      for (let i = 1; i <= 3; i++) {
        const ok = await agent.aiBoolean(
          '任务栏托盘区域存在折叠图标，外观是圆圈中有>箭头，位于常显托盘图标左侧',
          { deepThink: true }
        );
        if (ok === true) return;
        lastReason = `第 ${i} 次视觉识别未发现圆圈中有>箭头的折叠图标`;
        console.log(lastReason);
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      throw new Error(`折叠图标展示断言失败：${lastReason}`);
    };

    // 步骤 1: 折叠图标展示
    await uos.showDesktop();
    // 期望 1: 默认在折叠区域右侧，呈圆圈内有>箭头标识
    await assertFoldVisible();

    const pos = await agent.aiQuery(`定位${foldPrompt}，返回该图标中心位置的归一化坐标`, { deepThink: true });
    let x;
    let y;
    if (Array.isArray(pos)) {
      x = Number(pos[0]);
      y = Number(pos[1]);
      if (x <= 1) x *= 1000;
      if (y <= 1) y *= 1000;
    } else if (pos && typeof pos === 'object') {
      x = Number(pos.x);
      y = Number(pos.y);
      if (x <= 1) x *= 1000;
      if (y <= 1) y *= 1000;
    } else {
      const m = String(pos).match(/x\s*=\s*([\d.]+)[^y]*y\s*=\s*([\d.]+)/i);
      if (m) {
        x = Number(m[1]);
        y = Number(m[2]);
      }
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1000 || y < 0 || y > 1000) {
      throw new Error(`未能定位折叠图标坐标：${JSON.stringify(pos)}`);
    }
    console.log(`折叠图标定位成功：归一化坐标 x=${x} y=${y}`);

    console.log('用例 1833649 执行完毕');
  }, { timeout: 600000, tags: ['1833649', 'level3'] });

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
