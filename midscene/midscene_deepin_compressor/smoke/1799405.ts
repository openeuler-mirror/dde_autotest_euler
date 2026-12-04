/**
 * 用例 PMSID: 1799405
 * 用例标题: 右键解压缩（多选压缩包）
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：专用文件夹内仅放两个压缩包，保证 ctrl+a 精确多选
const WORK_DIR = 'mz1799405';
const FILE_A = 'a1.txt';
const FILE_B = 'b1.txt';
const ZIP_A = 'a1.zip';
const ZIP_B = 'b1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${WORK_DIR}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799405-右键解压缩多选', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：同一目录下多个压缩包（专用文件夹内仅含 a1.zip / b1.zip）
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${WORK_DIR}'`);
    await system.exec(`touch '${TEST_HOME}/Desktop/${WORK_DIR}/${FILE_A}' '${TEST_HOME}/Desktop/${WORK_DIR}/${FILE_B}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop/${WORK_DIR}' && zip -q '${ZIP_A}' '${FILE_A}' && zip -q '${ZIP_B}' '${FILE_B}' && rm -f '${FILE_A}' '${FILE_B}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799405-右键解压缩多选', async ({ device, uos, agent, system }) => {
    // 步骤 1: 在文件管理器中选中同一目录下的多个压缩包
    console.log('===== 步骤 1: 文件管理器中多选压缩包 =====');
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiDoubleClick(`名为${WORK_DIR}的文件夹`);
    await agent.aiWaitFor('文件管理器进入该文件夹，显示两个压缩包');
    await agent.aiTap(ZIP_A);
    await device.pressKey('ctrl', 'a');
    await agent.aiAssert('文件管理器中的两个压缩包处于选中状态');

    // 步骤 2: 右键菜单选择"解压"（多选中含压缩文档时菜单应有【解压】项）
    console.log('===== 步骤 2: 右键菜单选择解压 =====');
    await agent.aiRightClick(ZIP_A);
    try {
      await agent.aiTap('菜单中的解压');
    } catch (err) {
      // 取证：菜单中无解压项时截图留档
      await system.exec('scrot /tmp/opencode/menu1799405.png');
      throw err;
    }

    // 预期：弹出解压路径选择界面（AI 对该对话框的稳定描述：带打开/取消按钮的文件选择对话框）
    console.log('===== 步骤 3: 选择解压路径并打开 =====');
    await agent.aiWaitFor('显示带有打开和取消按钮的文件选择对话框');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap('打开按钮');
    await agent.aiAssert('解压成功');

    // CLI 判据：两个压缩包内的文件均解压到所选路径（容忍自动创建文件夹包裹一层）
    const findWait = async (name) => {
      for (let i = 0; i < 5; i++) {
        const r = await system.exec(`find '${TEST_HOME}/Desktop' -name '${name}' | head -1`);
        const f = String(r?.stdout || '').trim();
        if (f) return f;
        await system.exec('sleep 2');
      }
      return '';
    };
    const fa = await findWait(FILE_A);
    const fb = await findWait(FILE_B);
    if (!fa) throw new Error(`断言失败：${ZIP_A} 未解压到所选路径`);
    if (!fb) throw new Error(`断言失败：${ZIP_B} 未解压到所选路径`);
  }, { timeout: 600000, tags: ['1799405', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
