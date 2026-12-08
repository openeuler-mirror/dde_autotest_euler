/**
 * 用例 PMSID: 1503305
 * 用例标题: 【非arm&loongarch】【任务栏】【托盘区域】【电池】电源管理界面，性能模式默认状态检查
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1503305
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/托盘区域/电池
 */

// 用例仅适用于非 arm/loongarch 架构：aarch64、armv7l、loongarch64 等均属于排除范围
const isArmOrLoongArch = (arch) => /^(arm|aarch64|loong)/i.test(String(arch || '').trim());

describe('1503305-【非arm&loongarch】【任务栏】【托盘区域】【电池】电源管理界面，性能模式默认状态检查', () => {
  let pasi73Env;
  let archUnsupported = false;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    let machineArch = '';
    try {
      machineArch = String((await system.exec('uname -m')).stdout || '').trim();
    } catch (e) {
      machineArch = '';
    }
    archUnsupported = isArmOrLoongArch(machineArch) || isArmOrLoongArch(process.arch);
    if (archUnsupported) {
      console.log(`当前环境架构为 ${machineArch || process.arch}，本用例仅适用于非 arm/loongarch 架构，跳过执行`);
      return;
    }
    console.log(`当前环境架构为 ${machineArch || process.arch}，满足非 arm/loongarch 架构条件`);
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    if (archUnsupported) return;
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503305-【非arm&loongarch】【任务栏】【托盘区域】【电池】电源管理界面，性能模式默认状态检查', async ({ device, agent, uos, system }) => {
    if (archUnsupported) {
      console.log('当前为非 arm/loongarch 环境校验未通过，跳过用例执行');
      return;
    }
    console.log('开始执行用例 1503305: 【非arm&loongarch】【任务栏】【托盘区域】【电池】电源管理界面，性能模式默认状态检查');

    // 步骤 1: 点击任务栏上的电池图标进入电源管理界面，检查性能模式默认值
    let opened = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiTap('任务栏托盘区域中显示电量的小电池图标（不是网络、音量、快捷设置或时间图标）', { deepThink: true });
      try {
        await agent.aiWaitFor('电源管理界面已打开并显示性能模式选项', { timeout: 8000 });
        opened = true;
        console.log(`第${attempt}次打开电源管理界面成功`);
        break;
      } catch (e) {
        console.log(`第${attempt}次未打开电源管理界面：${e.message}`);
      }
    }
    if (!opened) throw new Error('未能通过电池图标打开电源管理界面');
    // 期望 1: 平衡模式被勾选
    await agent.aiAssert('电源管理界面中性能模式的"平衡模式"处于勾选/选中状态', { timeout: 10000 });

    console.log('用例 1503305 执行完毕');
  }, { timeout: 600000, tags: ['1503305', 'level3', 'laptop'] });

  afterEach(async ({ device, agent, uos, system }) => {
    if (archUnsupported) return;
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    if (archUnsupported) return;
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
