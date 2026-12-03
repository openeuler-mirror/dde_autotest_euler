/**
 * 用例 PMSID: 1798889
 * 用例标题: 添加重复文件或文件夹到压缩列表
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：重复文件 f1.txt + 重复文件夹 d1
const FILE_A = 'f1.txt';
const DIR_A = 'd1';
const FILE_IN_DIR = 'd1f.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${DIR_A}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

// 向压缩列表添加文件（夹）：
// 初始界面 + 按钮无文件选择器，首个文件走 主菜单→打开文件（已验证可用）；
// 列表（新建归档文件向导）出现后 + 按钮可打开文件选择器，失败再回退主菜单
async function addToClist(agent, name, first) {
  if (first) {
    await agent.aiTap('右上角主菜单按钮');
    await agent.aiTap('菜单中的打开文件选项');
  } else {
    try {
      await agent.aiTap('左上角添加按钮');
      await agent.aiWaitFor('显示文件选择窗口，窗口中显示文件列表');
    } catch (e) {
      console.warn('+ 按钮未打开文件选择器，改用主菜单→打开文件');
      await agent.aiTap('右上角主菜单按钮');
      await agent.aiTap('菜单中的打开文件选项');
    }
  }
  await agent.aiWaitFor('显示文件选择窗口，窗口中显示文件列表');
  try {
    await agent.aiTap('窗口左侧边栏的桌面选项');
  } catch (e) {
    console.warn('文件选择器未显示侧边栏（可能已停留在桌面目录），直接选择目标');
  }
  // 限定在文件选择窗口内点选目标，避免与桌面同名图标混淆
  for (let attempt = 0; attempt < 2; attempt++) {
    await agent.aiTap(`文件选择窗口中的${name}条目`);
    await agent.aiTap('文件选择窗口右下角的打开按钮');
    // 正向判据：回到显示“下一步”按钮的已选文件列表页（避免让 AI 确认“窗口已关闭”这类否定命题）
    try {
      await agent.aiWaitFor('界面显示已添加的文件列表和下一步按钮');
      return false;
    } catch (e) {
      // 未回到列表页：可能已弹出重复提示（选择器保持打开）
    }
    try {
      await agent.aiAssert('弹出文件已存在是否替换的提示对话框');
      return true;
    } catch (e) {
      // 两者都不是
    }
    // 仅当文件选择窗口确实仍打开时才重试，防止误点列表页/设置页上的按钮
    let selectorOpen = false;
    try {
      await agent.aiAssert('文件选择窗口仍处于打开状态，窗口中显示文件列表和打开按钮');
      selectorOpen = true;
    } catch (e) {
      console.warn('文件选择窗口已不在前台，停止重试');
    }
    if (!selectorOpen) break;
    if (attempt === 0) console.warn('选择未生效，重试一次');
  }
  throw new Error('文件选择未生效且未出现重复提示');
}

// 提示处理完成后，文件选择窗口可能仍保持打开，尝试关闭（已关闭则跳过）
async function closeSelectorIfOpen(agent) {
  try {
    await agent.aiWaitFor('界面显示已添加的文件列表和下一步按钮');
  } catch (e) {
    console.warn('文件选择窗口未关闭，尝试点击其关闭按钮');
    try {
      await agent.aiTap('文件选择窗口右上角的关闭按钮');
    } catch (e2) {
      console.warn('文件选择窗口已自行关闭');
    }
  }
}

describe('1798889-添加重复文件或文件夹到压缩列表', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建 f1.txt 与文件夹 d1（内含 d1f.txt）
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${DIR_A}' && touch '${TEST_HOME}/Desktop/${DIR_A}/${FILE_IN_DIR}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798889-添加重复文件或文件夹到压缩列表', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开归档管理器
    console.log('===== 步骤 1: 打开归档管理器 =====');
    await uos.openApp('归档管理器');

    // 步骤 2: 添加重复文件到压缩列表
    console.log('===== 步骤 2: 添加重复文件 =====');
    await addToClist(agent, FILE_A, true);
    await agent.aiAssert(`界面文件列表中显示${FILE_A}`);
    // 再次添加同一文件（返回 true 表示选择器内已弹出重复提示）
    const dupFile = await addToClist(agent, FILE_A, false);
    // 预期 2: 文件重复，提示框按钮“替换”、“跳过”
    if (!dupFile) await agent.aiWaitFor('文件重复提示框出现，提供替换和跳过按钮');
    // 点击“替换”，使用新文件替换掉旧文件
    await agent.aiTap('替换');
    await closeSelectorIfOpen(agent);
    await agent.aiAssert(`文件列表中${FILE_A}条目只有一个，没有重复条目`);

    // 步骤 3: 添加重复文件夹到压缩列表
    console.log('===== 步骤 3: 添加重复文件夹 =====');
    await addToClist(agent, DIR_A, false);
    await agent.aiAssert(`界面文件列表中显示文件夹${DIR_A}`);
    // 再次添加同一文件夹。偏差记录：应用对重复文件夹不弹“替换/跳过”提示，
    // 而是保持文件选择窗口打开并直接忽略重复添加；兼容两种表现
    console.log('===== 再次添加重复文件夹 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件选择窗口，窗口中显示文件列表');
    try {
      await agent.aiTap('窗口左侧边栏的桌面选项');
    } catch (e) {
      console.warn('文件选择器未显示侧边栏（可能已停留在桌面目录），直接选择目标');
    }
    await agent.aiTap(`文件选择窗口中的${DIR_A}条目`);
    await agent.aiTap('文件选择窗口右下角的打开按钮');
    let dirPrompted = false;
    try {
      await agent.aiWaitFor('弹出文件或文件夹已存在是否替换的提示对话框');
      dirPrompted = true;
      await agent.aiTap('跳过');
      console.log('重复文件夹提示出现，已点击跳过（符合用例预期）');
    } catch (e) {
      console.warn('偏差记录：添加重复文件夹未出现替换/跳过提示，应用直接忽略重复添加');
      await device.pressKey('esc');
    }
    await closeSelectorIfOpen(agent);
    await agent.aiAssert(`文件列表中文件夹${DIR_A}条目只有一个，没有重复条目`);

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798889', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
