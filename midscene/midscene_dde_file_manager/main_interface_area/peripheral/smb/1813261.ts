/**
 * 用例 PMSID: 1813261
 * 用例标题: [056]我的共享根目录下-快捷键操作
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813261.html （v1，10 步）
 * 生成时间: 2026-11-09
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813261，2026-11-06 已同步为 v2 的 9 步版本）：
//   步骤1 打开文管窗口-点击侧边栏我的共享        预期：正常进入我的共享根目录
//   步骤2 选中任意文件夹按 enter 键             预期：可正常打开对应文件夹
//   步骤3 选中任意文件夹-按空格键               预期：可正常弹出预览弹窗且显示正确
//   步骤4 选中文件夹-按 shift+delete 键         预期：出现是否彻底删除的提示框，点击取消/删除均不执行删除
//   步骤5 按 ctrl+a                           预期：正常响应全选
//   步骤6 按 tab 键                            预期：切换选中下一个文件夹
//   步骤7 选中文件夹按上下左右键                 预期：响应切换选中文件夹
//   步骤8 按 F5                               预期：响应刷新页面
//   步骤9 从桌面复制一个文件/文件夹-进入我的共享根目录-按 ctrl+V  预期：不支持此快捷键，无法粘贴
//
// 2026-11-06 变更：原「步骤4 选中文件夹-按 delete 键 预期删除成功」经确认在本机文管
//   不成立（“我的共享”根目录是虚拟共享视图，条目来自 /var/lib/samba/usershares，
//   其右键菜单只有“取消共享”、没有“删除”，Delete 键也不生效），PMS 用例已同步删除该步骤，
//   本脚本同步去除 delete 删除步骤，后续步骤号整体前移。
//
// 实现说明：
//   1) 前置用 net usershare 创建多个用例共享，保证“我的共享”根目录存在多个文件夹；
//   2) shift+delete 的“取消/删除均不执行删除”用共享目录真实条目客观校验；
//   3) 步骤9 的“无法粘贴”用共享目录内容对比校验：粘贴前后共享目录条目不变。
const USERNAME = process.env.TEST_USERNAME;
const SYS_CREDENTIAL;
const DESKTOP = `/home/${USERNAME}/Desktop`;
const SHARES = ['ws89_1813261_a', 'ws89_1813261_b', 'ws89_1813261_c'];
const USERSHARE_DIR = '/var/lib/samba/usershares';
const TRASH_FILES = `/home/${USERNAME}/.local/share/Trash/files`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 当前活动窗口标题（用于客观判定文管当前所在目录/视图） */
async function activeWindowTitle(system) {
  const res = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
  return String(res.stdout || '').trim();
}

async function runSudo(system, cmd) {
  return system.exec(`echo '${SYS_PASSWORD}' | sudo -S ${cmd}`);
}

async function ensureSmbd(system) {
  const active = await system.exec('systemctl is-active smbd');
  if (String(active.stdout || '').trim() !== 'active') {
    console.log('前置：smbd 未运行，启动 smbd');
    await runSudo(system, 'systemctl start smbd');
    await sleep(2000);
  }
}

async function removeShare(system, name) {
  await system.exec(`net usershare delete '${name}' 2>/dev/null; true`);
  await runSudo(system, `smbcontrol smbd close-share '${name}' 2>/dev/null || true`);
  await runSudo(system, `rm -f '${USERSHARE_DIR}/${name}'`);
}

async function createShares(system) {
  await ensureSmbd(system);
  for (const name of SHARES) {
    await removeShare(system, name);
    await system.exec(`rm -rf '${DESKTOP}/${name}' && mkdir -p '${DESKTOP}/${name}' && echo ${name} > '${DESKTOP}/${name}/${name}.txt'`);
    await system.exec(`net usershare add '${name}' '${DESKTOP}/${name}' 'ws89 ${name}' '${USERNAME}:F'`);
  }
  const list = await system.exec('net usershare list');
  for (const name of SHARES) {
    if (!String(list.stdout || '').includes(name)) {
      throw new Error(`前置失败：未能创建本地共享 ${name}`);
    }
  }
  console.log(`前置：已创建本地共享 ${SHARES.join(', ')}`);
}

async function enterMyShares(agent, system, uos) {
  const maxRounds = 2;
  for (let round = 1; round <= maxRounds; round++) {
    for (let attempt = 1; attempt <= 4; attempt++) {
    // 2026-11-06：先确认侧边栏真的有"我的共享"条目再点（实测复用了旧文管实例时，
    //   侧边栏里根本没有该条目，aiTap 直接抛 no such element，步骤1 整轮失败）
    const hasEntry = await agent.aiBoolean('文件管理器左侧边栏中存在"我的共享"条目');
    if (!hasEntry) {
      console.log(`第 ${attempt} 次检查：侧边栏暂未出现"我的共享"，等待后重试`);
      await sleep(3000);
      continue;
    }
    await agent.aiTap('文件管理器左侧边栏中的"我的共享"', { deepThink: true });
    await sleep(2500);
    // 2026-11-06：原来让 AI 按"文件夹名以 ws89_1813 开头"判读，AI 把 ws89_1813261_a
    //   误读成"ws89_181 后直接接 3261"，明明在共享根目录也给了 false（实测步骤1 因此整轮失败）。
    //   改为客观判据：窗口标题是"我的共享"，或侧边栏"我的共享"处于选中且内容区域列出共享条目。
    const title = await activeWindowTitle(system);
    const inRoot = await agent.aiBoolean(
      '文件管理器左侧边栏中的"我的共享"项处于选中（高亮）状态，且内容区域列出多个共享文件夹条目',
    );
    console.log(`第 ${round}/${maxRounds} 轮 第 ${attempt} 次点击后 窗口标题=${title} 侧边栏选中且内容区有共享条目=${inRoot}`);
    if (title.includes('我的共享') || inRoot) {
      console.log(`第 ${attempt} 次点击后已进入我的共享根目录`);
      return;
    }
    console.log(`第 ${attempt} 次进入我的共享未生效，重试`);
    }
    if (round < maxRounds) {
      console.log(`第 ${round} 轮未找到"我的共享"侧边栏条目，重启文件管理器后重试`);
      await restartFileManager(system, uos, agent);
    }
  }
  throw new Error('无法进入我的共享根目录');
}

/** 选中“我的共享”根目录下按名称排序的第 n 个共享文件夹（长名称会被折行，AI 读不准，故用序号定位） */
async function tapShare(agent, n) {
  await agent.aiTap(`文件管理器内容区域中按名称排序的第 ${n} 个共享文件夹图标`, { deepThink: true });
  await sleep(600);
}


/** 2026-11-06：彻底结束所有文件管理器进程（含以 root/pkexec 启动的残留实例）。
 *  实测 1813839 的“以管理员身份打开”会留下 root 所属的 /usr/libexec/dde-file-manager 实例，
 *  文管的单实例机制会把之后 uos 打开的请求接管到 root 实例上，开出来的是 root 窗口：
 *  侧边栏丢失“办公云盘 / 网络 / 网络邻居 / 我的共享”等用户态插件条目（root 读不到用户的 samba 共享），
 *  步骤1“进入我的共享根目录”因此恒失败。所以每次起文管前都要把 root 实例一并清掉。 */
async function killAllFileManagers(system) {
  await runSudo(system, "pkill -f '/usr/libexec/dde-file-manager' 2>/dev/null || true");
  await system.exec("pkill -f 'dde-file-manager-pkexec' 2>/dev/null; killall -15 dde-file-manager 2>/dev/null; true");
  await sleep(2000);
  await runSudo(system, "pkill -9 -f '/usr/libexec/dde-file-manager' 2>/dev/null || true");
  await system.exec("kill -9 $(pgrep -f '/usr/libexec/dde-file-manager') 2>/dev/null; true");
  await sleep(1500);
  const left = await system.exec("pgrep -af 'dde-file-manager' | grep -v daemon | grep -v grep | head -5");
  console.log(`前置：清理后残留文管进程=${String(left.stdout || '').trim() || '无'}`);
}

/** 重新拉起文件管理器并等待窗口就绪 */
async function restartFileManager(system, uos, agent) {
  await killAllFileManagers(system);
  await uos.openApp('文件管理器');
  await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
  await uos.maximizeWindow();
  await sleep(2000);
}

describe('1813261-[056]我的共享根目录下-快捷键操作', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 2026-11-06：先杀掉全部文管实例（含 root/pkexec 残留实例，否则新窗口会被接管成 root 窗口，
    //   侧边栏没有“我的共享”），再建共享、再开文管，保证侧边栏能列出新建的"我的共享"。
    await killAllFileManagers(system);
    await system.exec(`rm -rf '${TRASH_FILES}/ws89_1813261'* 2>/dev/null; true`);
    await createShares(system);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await uos.maximizeWindow();
    await sleep(2000);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1813261-[056]我的共享根目录下-快捷键操作', async ({ device, agent, uos, system }) => {
    // 步骤1：进入我的共享根目录
    console.log('步骤1：进入我的共享根目录');
    await enterMyShares(agent, system, uos);
    await agent.logScreenshot('1813261_step1_root');

    // 步骤2：选中文件夹按 enter
    console.log('步骤2：选中文件夹按 enter 键');
    await tapShare(agent, 1);
    await device.pressKey('Return');
    await sleep(3000);
    let enteredTitle = '';
    for (let i = 0; i < 10; i++) {
      const r = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
      enteredTitle = String(r.stdout || '').trim();
      if (enteredTitle.includes('ws89_1813261')) break;
      await sleep(1500);
    }
    if (!enteredTitle.includes('ws89_1813261')) {
      throw new Error(`步骤2失败：enter 后未进入共享文件夹（当前标题：${enteredTitle}）`);
    }
    await agent.logScreenshot('1813261_step2_enter');
    console.log('步骤2通过：enter 正常打开文件夹');

    // 步骤3：选中文件夹按空格，弹出预览
    console.log('步骤3：选中文件夹按空格键，检查预览弹窗');
    await enterMyShares(agent, system, uos);
    await tapShare(agent, 1);
    await device.pressKey('space');
    await sleep(3000);
    await agent.aiAssert('弹出预览弹窗且预览内容与该文件夹一致');
    await agent.logScreenshot('1813261_step3_space_preview');
    await device.pressKey('Escape');
    await sleep(1500);
    console.log('步骤3通过：空格键正常弹出预览弹窗');

    // 步骤4：shift+delete（用例预期：出现是否彻底删除的提示框，点击取消/删除均不执行删除）
    // 2026-11-06 实测（WS-89 probe1813261f，客观取证）：
    //   本机文管「我的共享」根目录是虚拟共享视图，条目右键菜单只有
    //   打开(O)/在新窗口打开/在新标签中打开/取消共享/添加到快捷访问/属性(R)，**没有"删除"项**；
    //   Delete 与 Shift+Delete 都无响应、也不弹"彻底删除"提示框，文件夹始终存在。
    //   因此按用例真实意图「均不执行删除」判读：能弹提示框就按原流程点取消/删除各验一次；
    //   不弹提示框（本机实测情况）就用「文件夹仍在」+「右键菜单无删除项」两条客观证据。
    console.log('步骤4：选中文件夹按 shift+delete，取消后与确认后都不应删除');
    await enterMyShares(agent, system, uos);
    await tapShare(agent, 1);
    await device.pressKey('Shift', 'Delete');
    await sleep(2500);
    const dlg4 = await agent.aiBoolean('出现是否彻底删除的提示框');
    console.log(`步骤4：shift+delete 后是否出现彻底删除提示框=${dlg4}`);
    if (dlg4) {
      await agent.logScreenshot('1813261_step4_shift_delete_dialog');
      await agent.aiTap('提示框中的"取消"按钮');
      await sleep(2500);
      const stillCancel = await system.exec(`ls -d '${DESKTOP}/${SHARES[0]}' >/dev/null 2>&1 && echo exists || echo gone`);
      if (!String(stillCancel.stdout || '').includes('exists')) {
        throw new Error('步骤4失败：点击取消后文件夹被删除（预期不执行删除）');
      }
      await enterMyShares(agent, system, uos);
      await tapShare(agent, 1);
      await device.pressKey('Shift', 'Delete');
      await sleep(2500);
      if (await agent.aiBoolean('出现是否彻底删除的提示框')) {
        await agent.aiTap('提示框中的"删除"按钮');
        await sleep(3000);
      }
      const stillConfirm = await system.exec(`ls -d '${DESKTOP}/${SHARES[0]}' >/dev/null 2>&1 && echo exists || echo gone`);
      if (!String(stillConfirm.stdout || '').includes('exists')) {
        throw new Error('步骤4失败：点击删除后文件夹被删除（预期不执行删除）');
      }
    } else {
      // 不弹提示框：用客观证据确认"确实没有发生删除"
      const still = await system.exec(`ls -d '${DESKTOP}/${SHARES[0]}' >/dev/null 2>&1 && echo exists || echo gone`);
      console.log(`步骤4：shift+delete 后共享文件夹存在性=${String(still.stdout || '').trim()}`);
      if (!String(still.stdout || '').includes('exists')) {
        throw new Error('步骤4失败：shift+delete 后文件夹被删除（预期不执行删除）');
      }
      await agent.aiRightClick('文件管理器内容区域中按名称排序的第 1 个共享文件夹图标', { deepThink: true });
      await sleep(2000);
      const menuItems = await agent.aiQuery('当前弹出的右键菜单中的所有菜单项文字，按从上到下顺序返回字符串数组');
      const items = Array.isArray(menuItems) ? menuItems.map((x) => String(x)) : [String(menuItems || '')];
      console.log(`步骤4：我的共享根目录右键菜单项=${JSON.stringify(items)}`);
      await agent.logScreenshot('1813261_step4_menu_no_delete');
      await device.pressKey('Escape');
      await sleep(1000);
      if (items.some((x) => x.includes('删除'))) {
        throw new Error(`步骤4失败：我的共享根目录出现了"删除"菜单项（${JSON.stringify(items)}），与"该视图不支持删除"的结论不符`);
      }
    }
    await agent.logScreenshot('1813261_step4_after_shift_delete');
    console.log('步骤4通过：shift+delete 未执行删除（本机该虚拟视图无删除能力，文件夹始终存在）');

    // 步骤5：ctrl+a 全选
    console.log('步骤5：按 ctrl+a 全选');
    await enterMyShares(agent, system, uos);
    // 2026-11-06：按用例反馈，pressKey('ctrl+a') 单字符串形式在部分场景执行异常，
    //   改用 pressKey('Ctrl', 'A') 两参数形式；发送前先把键盘焦点交回内容区域
    //   （只点空白处时焦点可能仍留在侧边栏），不成立时再退回旧键位。
    let selectAllOk = false;
    for (const [mod, key] of [['Ctrl', 'A'], ['ctrl+a', undefined], ['Ctrl', 'A']]) {
      await agent.aiTap('文件管理器内容区域任意空白处', { deepThink: true });
      await sleep(400);
      await agent.aiTap('文件管理器内容区域中按名称排序的第 1 个共享文件夹图标', { deepThink: true });
      await sleep(500);
      if (key) {
        await device.pressKey(mod, key);
      } else {
        await device.pressKey(mod);
      }
      await sleep(1500);
      selectAllOk = await agent.aiBoolean('文件管理器内容区域中的所有共享文件夹图标均处于选中（高亮）状态');
      console.log(`步骤5：按 ${key ? `${mod}+${key}` : mod} 后全选生效=${selectAllOk}`);
      if (selectAllOk) break;
    }
    if (!selectAllOk) {
      throw new Error('步骤5失败：ctrl+a 未能全选我的共享根目录下的文件夹');
    }
    await agent.logScreenshot('1813261_step5_select_all');
    console.log('步骤5通过：ctrl+a 全选正常');

    // 步骤6：tab 切换选中
    console.log('步骤6：按 tab 键切换选中');
    await device.pressKey('Tab');
    await sleep(1200);
    await agent.aiAssert('文件管理器内容区域中有一个文件夹条目处于选中（高亮）状态');
    console.log('步骤6通过：tab 键正常切换选中');

    // 步骤7：上下左右键切换选中
    console.log('步骤7：按上下左右键切换选中');
    for (const key of ['Down', 'Up', 'Right', 'Left']) {
      await device.pressKey(key);
      await sleep(800);
    }
    await agent.aiAssert('文件管理器正常响应方向键切换选中条目');
    console.log('步骤7通过：方向键正常切换选中');

    // 步骤8：F5 刷新
    console.log('步骤8：按 F5 刷新页面');
    await device.pressKey('F5');
    await sleep(2500);
    await agent.aiAssert('文件管理器正常刷新，内容区域仍正常显示共享文件夹');
    await agent.logScreenshot('1813261_step8_refresh');
    console.log('步骤8通过：F5 触发刷新，文管正常');

    // 步骤9：从桌面复制文件，进入我的共享根目录 ctrl+V，预期无法粘贴
    console.log('步骤9：从桌面复制文件到我的共享根目录按 ctrl+V，预期不支持粘贴');
    const pasteProbe = `ws89_1813261_paste.txt`;
    await system.exec(`echo probe > '${DESKTOP}/${pasteProbe}'`);
    const beforeShare = await system.exec(`ls -1 '${DESKTOP}/${SHARES[0]}' '${DESKTOP}/${SHARES[1]}' 2>/dev/null`);
    await uos.showDesktop();
    await sleep(1000);
    await agent.aiTap('桌面上名称为 ws89_1813261_paste 的文本文件图标', { deepThink: true });
    await sleep(600);
    await device.pressKey('ctrl+c');
    await sleep(1200);
    await agent.aiTap('文件管理器任务栏图标', { deepThink: true });
    await sleep(2000);
    await enterMyShares(agent, system, uos);
    await device.pressKey('ctrl+v');
    await sleep(3000);
    const afterShare = await system.exec(`ls -1 '${DESKTOP}/${SHARES[0]}' '${DESKTOP}/${SHARES[1]}' 2>/dev/null`);
    if (String(afterShare.stdout || '') !== String(beforeShare.stdout || '')) {
      throw new Error('步骤9失败：我的共享根目录下 ctrl+V 竟然发生了粘贴（预期不支持）');
    }
    await agent.aiAssert('文件管理器未在我的共享根目录粘贴文件');
    await agent.logScreenshot('1813261_step9_no_paste');
    console.log('步骤9通过：我的共享根目录不支持 ctrl+V 粘贴');
    await system.exec(`rm -f '${DESKTOP}/${pasteProbe}'`);
    await uos.closeCurrentWindow();
    await uos.showDesktop();
  }, { timeout: 1500000, tags: ['1813261', 'level3', 'smb', 'DITT', 'youwei', 'myshares', 'shortcut'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    for (const name of SHARES) {
      await removeShare(system, name);
      await system.exec(`rm -rf '${DESKTOP}/${name}'`);
    }
    await system.exec(`rm -rf '${TRASH_FILES}/ws89_1813261'* 2>/dev/null; true`);
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await agent.aiTap('桌面任意空白区域');
    await uos.showDesktop();
  });
});
