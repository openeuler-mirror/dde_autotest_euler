/**
 * 用例 PMSID: 1955983
 * 用例标题: 【任务栏】【窗口规则】任务栏位置上，应用窗口拖动不可重叠
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1955983-【任务栏】【窗口规则】任务栏位置上，应用窗口拖动不可重叠', () => {
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_HIDE = (m) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode -v ${m}`;
  const GET_POS = `dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position`;
  const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置：系统运行正常，任务栏默认一直显示，设置任务栏位置：上
    await system.exec(SET_POS('top'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await agent.aiAssert('任务栏显示在屏幕顶部');
    // 打开文本编辑器应用窗口（直接启动进程，避免启动器偶发打不开）
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await system.exec('nohup deepin-editor >/dev/null 2>&1 &');
    for (let i = 0; i < 20; i++) {
      const output = (await system.exec('wmctrl -l')).stdout;
      if (output.includes('文本编辑器')) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      if (i === 19) {
        throw new Error('文本编辑器启动失败');
      }
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
    // deepin-editor 可能同时打开启动窗口和文档窗口，将面积较小的窗口最小化，仅保留文档窗口
    for (let k = 0; k < 3; k++) {
      const listOut = (await system.exec('wmctrl -lG')).stdout;
      const wins = listOut.split('\n').filter(item => item.includes('文本编辑器')).map(line => {
        const p = line.trim().split(/\s+/);
        return { id: p[0], area: parseInt(p[4], 10) * parseInt(p[5], 10) };
      }).sort((a, b) => b.area - a.area);
      if (wins.length <= 1) {
        break;
      }
      for (const win of wins.slice(1)) {
        await system.exec(`wmctrl -i -r ${win.id} -b add,hidden || true`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1955983-【任务栏】【窗口规则】任务栏位置上，应用窗口拖动不可重叠', async ({ device, agent, uos, system }) => {
    const position = (await system.exec(GET_POS)).stdout.trim();
    if (!position.includes('top')) {
      throw new Error(`任务栏位置不是顶部，当前配置值: ${position}`);
    }

    // 步骤1：打开任意应用窗口，如：控制中心，文管，终端，手动拖动窗口到上方与任务栏重叠
    console.log('步骤 1: 拖动应用窗口到顶部任务栏区域');
    await agent.aiDrag('文本编辑器窗口标题栏', '屏幕最顶部区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验1：不可与任务栏重叠，应用窗口标题栏不可移入重叠，以防止无法拖动使用
    await agent.aiAssert('文本编辑器窗口无法与顶部任务栏重叠，窗口标题栏停留在任务栏下方，未被任务栏遮挡，窗口仍可正常拖动和操作');

    // 补充检查: 再次尝试拖动标题栏到屏幕最顶部，仍不可重叠
    console.log('步骤 2: 再次尝试将窗口标题栏拖入顶部任务栏');
    await agent.aiDrag('文本编辑器窗口标题栏', '屏幕顶部边缘', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('文本编辑器窗口标题栏仍保持在顶部任务栏下方，无法移入或被任务栏遮挡，界面显示正常');

  }, { timeout: 600000, tags: ['1955983', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await uos.showDesktop();
  });
});
