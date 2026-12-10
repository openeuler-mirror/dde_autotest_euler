/**
 
 * 用例 PMSID: 1672063
 * 用例标题：添加工作区动效展示
 * 生成时间: 2026-09-17 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672063-添加工作区动效展示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672063-添加工作区动效展示', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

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

    // 当前工作区数量（wmctrl -d 行数，确定性权威，最大 6 个）
    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // ========== 前置条件：工作区数量为1，进入多任务视图界面 ==========
    console.log('前置条件：调整工作区数量为1，并进入多任务视图');
    // 用 wmctrl 确定性设置工作区数量为 1
    await system.exec('wmctrl -n 1');
    {
      const deadline = Date.now() + 15000;
      let c = await workspaceCount();
      while (Date.now() < deadline && c !== 1) {
        await sleep(800);
        c = await workspaceCount();
      }
      if (c !== 1) throw new Error(`前置条件失败：工作区数量应为1，实际=${c}`);
      console.log(`前置条件确认：工作区数量=${c}`);
    }
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(800);

    // 进入多任务视图
    console.log('前置条件：进入多任务视图界面');
    await enterMultitask();
    await sleep(1200);
    await agent.aiAssert('当前页面显示大于等于1个工作区');

    // ========== 步骤1：连续添加工作区，检查添加工作区动效 ==========
    console.log('步骤1：连续添加工作区，检查添加工作区动效');
    // 第1次点击【+】号添加工作区
    await agent.aiTap('右上角添加工作区按钮加号', { deepThink: true });
    await sleep(1200);
    // 预期：新工作区及任务图背景图从右侧向左滑入，新加入的工作区前面的工作区向前滑动
    await agent.aiAssert('当前页面显示大于等于2个工作区', { deepThink: true });

    // 第2次点击【+】号添加工作区
    await agent.aiTap('右上角添加工作区按钮加号', { deepThink: true });
    await sleep(1200);
    // 预期：新工作区及任务图背景图从右侧向左滑入，新加入的工作区前面的工作区向前滑动
    await agent.aiAssert('当前页面显示大于等于3个工作区', { deepThink: true });

    // ========== 步骤2：点击【+】号添加工作区后，鼠标不移开 ==========
    console.log('步骤2：点击【+】号添加工作区后，鼠标不移开');
    await agent.aiTap('右上角添加工作区按钮加号', { deepThink: true });
    await sleep(1200);
    // 预期：【+】号按钮下层不会显示上一个工作区壁纸残留
    await agent.aiAssert('【+】号按钮下层不会显示上一个工作区壁纸残留', { deepThink: true });
    await agent.aiAssert('当前页面显示大于等于4个工作区', { deepThink: true });

    // ========== 步骤3：鼠标移入【+】号按钮处，查看【+】号按钮和背景显示 ==========
    console.log('步骤3：鼠标移入【+】号按钮处，查看【+】号按钮和背景显示');
    await agent.aiHover('右上角添加工作区按钮加号');
    await sleep(800);
    // 预期：加号按钮与背景均显示正常（不会出现错位显示等异常情况）
    await agent.aiAssert('加号按钮与背景均显示正常，不会出现错位显示等异常情况', { deepThink: true });

    // ========== 步骤4：鼠标悬停【+】号按钮处，键盘多次按下 Alt+加号 直到满6个工作区 ==========
    console.log('步骤4：鼠标悬停【+】号按钮处，键盘多次按下 Alt+加号 直到满6个工作区');
    await agent.aiHover('右上角添加工作区按钮加号');
    // 当前为4个工作区，连续输入2次 Alt+=（Alt+加号）添加工作区到6个
    console.log('连续输入2次 Alt+= 添加工作区到6个');
    for (let i = 0; i < 2; i++) {
      await device.pressKey('Alt', 'equal');
      await sleep(1200);
    }
    await sleep(800);
    await agent.aiAssert('当前页面显示大于等于6个工作区', { deepThink: true });
    // 预期：满6个工作区后，鼠标悬停处不再继续显示工作区壁纸预览
    await agent.aiAssert('鼠标悬停【+】号按钮处不再继续显示工作区壁纸预览，加号按钮及背景显示正常', { deepThink: true });
  }, { timeout: 600000, tags: ['1672063', 'level2', 'multi-task_view'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 释放所有按键，避免按键一直处于按下状态
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 退出残留的多任务视图状态
    await system.exec('xdotool key --clearmodifiers Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 还原工作区数量为 1 个并切回工作区 1 号
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});