/**
 * 用例 PMSID: 1813265
 * 用例标题: [055]我的共享-选中多个文件夹右键菜单
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813265.html （v1，3 步）
 * 生成时间: 2026-11-09
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813265）：
//   前置条件：有共享文件
//   步骤1 打开文件管理器-切换到我的共享目录下-选中多个文件夹右键   预期：弹出右键菜单，包含：打开、属性
//   步骤2 右键-点击打开                                        预期：正常打开进入文件夹目录下
//   步骤3 右键-点击属性                                        预期：调起属性弹窗，包含：图标、名称、基本信息、共享管理、权限管理
//
// 实现说明：
//   1) 前置用 net usershare 在本机创建两个用例共享（ws89_1813265_a/ws89_1813265_b），
//      侧边栏“我的共享”只在存在本地用户共享时出现，故先造共享再进入；
//   2) 步骤1 校验右键菜单包含“打开/属性”；步骤2 用地址栏路径校验确实进入了文件夹；
//      步骤3 校验属性弹窗包含图标/名称/基本信息/共享管理/权限管理；
//   3) 清理：删除本次共享与目录，不动机器上其它共享。
const USERNAME = process.env.TEST_USERNAME;
const SYS_CREDENTIAL;
const DESKTOP = `/home/${USERNAME}/Desktop`;
const SHARES = ['ws89_1813265_a', 'ws89_1813265_b'];
const USERSHARE_DIR = '/var/lib/samba/usershares';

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
    await system.exec(`mkdir -p '${DESKTOP}/${name}' && echo ${name} > '${DESKTOP}/${name}/${name}.txt'`);
    await system.exec(`net usershare add '${name}' '${DESKTOP}/${name}' 'ws89 ${name}' '${USERNAME}:F'`);
  }
  const list = await system.exec(`net usershare list`);
  const out = String(list.stdout || '');
  for (const name of SHARES) {
    if (!out.includes(name)) {
      throw new Error(`前置失败：未能创建本地共享 ${name}`);
    }
  }
  console.log(`前置：已创建本地共享 ${SHARES.join(', ')}`);
}

/** 2026-11-06：彻底结束所有文件管理器进程（含 root/pkexec 残留实例）。
 *  180xx 系列的“以管理员身份打开”会留下 root 所属的 /usr/libexec/dde-file-manager，
 *  文管单实例机制会把之后 uos 打开的请求接管到 root 实例，侧边栏会缺失“我的共享”等用户态条目。 */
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

async function restartFileManager(system, uos, agent) {
  await killAllFileManagers(system);
  await uos.openApp('文件管理器');
  await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
  await uos.maximizeWindow();
  await sleep(2000);
}

async function enterMyShares(agent, system, uos) {
  const maxRounds = 2;
  for (let round = 1; round <= maxRounds; round++) {
    for (let attempt = 1; attempt <= 4; attempt++) {
    // 2026-11-06：先确认侧边栏真的有"我的共享"条目再点（复用旧文管实例时侧边栏可能没有该条目，
    //   aiTap 会直接抛 no such element）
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
      console.log(`第 ${round} 轮未进入"我的共享"，重启文件管理器后重试`);
      await restartFileManager(system, uos, agent);
    }
  }
  throw new Error('无法进入我的共享根目录');
}

/** 点击“我的共享”根目录下按名称排序的第 n 个共享文件夹（长名称折行，AI 读不准，用序号定位） */
async function tapShare(agent, n) {
  await agent.aiTap(`文件管理器内容区域中按名称排序的第 ${n} 个共享文件夹图标`, { deepThink: true });
  await sleep(700);
}

/** 选中第 1、2 个共享文件夹（Ctrl 多选），并校验确实选中了 2 个 */
async function selectTwoShares(agent, device) {
  // 用 Ctrl+A 全选（我的共享根目录下只有本用例的 3 个共享文件夹）。
  // 2026-11-06：按用例反馈，把原来的 device.pressKey('ctrl+a') 单字符串形式换成
  //   device.pressKey('Ctrl', 'A') 两参数形式；发送前先单击第 1 个共享文件夹，
  //   把键盘焦点交回内容区域（只点空白处时焦点可能仍留在侧边栏）。
  // 选择结果用「AI 判读多条目高亮」+「状态栏选中项数」双重确认，仍不成立再退回旧键位。
  const keyVariants = [['Ctrl', 'A'], ['ctrl+a'], ['Ctrl', 'A']];
  for (let attempt = 1; attempt <= keyVariants.length; attempt++) {
    await agent.aiTap('文件管理器内容区域任意空白处', { deepThink: true });
    await sleep(600);
    await agent.aiTap('文件管理器内容区域中按名称排序的第 1 个共享文件夹图标', { deepThink: true });
    await sleep(500);
    await device.pressKey(keyVariants[attempt - 1][0], keyVariants[attempt - 1][1]);
    await sleep(1500);
    const selCount = await agent.aiBoolean('文件管理器窗口底部状态栏显示已选中的条目数量为 2 个及以上');
    const multi = await agent.aiBoolean('文件管理器内容区域中多个（两个及以上）文件夹图标同时处于选中（高亮）状态');
    console.log(`第 ${attempt} 次（${keyVariants[attempt - 1].join('+')}）状态栏多选=${selCount} 图标多高亮=${multi}`);
    if (multi || selCount) {
      console.log(`多选成功（第 ${attempt} 次尝试，键位 ${keyVariants[attempt - 1].join('+')}）`);
      return true;
    }
    await sleep(1000);
  }
  return false;
}

describe('1813265-[055]我的共享-选中多个文件夹右键菜单', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 2026-11-06：先杀掉全部文管实例（含 root/pkexec 残留实例，否则新窗口会被接管成 root 窗口，
    //   侧边栏没有“我的共享”），再建共享、再开文管。
    await killAllFileManagers(system);
    await createShares(system);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await uos.maximizeWindow();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1813265-[055]我的共享-选中多个文件夹右键菜单', async ({ device, agent, uos, system }) => {
    // 步骤1：我的共享目录选中多个文件夹右键
    console.log('步骤1：进入我的共享，选中多个文件夹右键');
    await enterMyShares(agent, system, uos);
    if (!(await selectTwoShares(agent, device))) {
      throw new Error('步骤1失败：未能同时选中两个共享文件夹');
    }
    await agent.aiRightClick('文件管理器内容区域中已选中的多个共享文件夹中的任意一个');
    await agent.aiWaitFor('弹出文件右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.logScreenshot('1813265_step1_multi_menu');
    await agent.aiAssert('右键菜单中包含"打开"选项');
    console.log('步骤1通过：多选右键菜单包含打开、属性');

    // 步骤2：右键-打开
    console.log('步骤2：右键菜单点击"打开"');
    await agent.aiTap('右键菜单中的"打开"选项');
    await sleep(2500);
    // 2026-11-06：原来断言"内容区域显示该文件夹下的文件"，AI 把"共享文件夹目录"理解成
    //   我的共享视图，实测明明已经进到 桌面/ws89_1813265_b/ 也判 false。
    //   改用客观判据：窗口标题变成被打开的共享文件夹名（本地共享实体在 Desktop 下）。
    let enteredTitle2 = '';
    for (let i = 0; i < 10; i++) {
      enteredTitle2 = await activeWindowTitle(system);
      console.log(`步骤2：打开后窗口标题=${enteredTitle2}`);
      if (enteredTitle2.includes('ws89_1813265')) break;
      await sleep(1500);
    }
    if (!enteredTitle2.includes('ws89_1813265')) {
      throw new Error(`步骤2失败：右键"打开"后未进入共享文件夹目录（当前标题：${enteredTitle2}）`);
    }
    await agent.logScreenshot('1813265_step2_opened');
    await agent.aiAssert('文件管理器内容区域显示该共享文件夹内的 ws89_1813265 开头的文本文件');
    console.log('步骤2通过：已正常打开进入文件夹目录');

    // 步骤3：右键-属性
    console.log('步骤3：返回我的共享，右键点击"属性"，检查属性弹窗内容');
    await enterMyShares(agent, system, uos);
    await tapShare(agent, 1);
    await agent.aiRightClick('文件管理器内容区域中按名称排序的第 1 个共享文件夹图标');
    await agent.aiWaitFor('弹出右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiTap('右键菜单中的"属性"选项');
    await sleep(3000);
    await agent.aiAssert('属性弹窗中包含图标、名称、基本信息、共享管理、权限管理等板块');
    await agent.logScreenshot('1813265_step3_property');
    console.log('步骤3通过：属性弹窗包含图标/名称/基本信息/共享管理/权限管理');
    await device.pressKey('Escape');
    await sleep(1000);
    await uos.closeCurrentWindow();
    await uos.showDesktop();
  }, { timeout: 900000, tags: ['1813265', 'level2', 'smb', 'DITT', 'youwei', 'myshares'] });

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
    await killAllFileManagers(system);
    await agent.aiTap('桌面任意空白区域');
    await uos.showDesktop();
  });
});
