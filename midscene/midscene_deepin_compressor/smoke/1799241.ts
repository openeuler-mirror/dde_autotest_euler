/**
 * 用例 PMSID: 1799241
 * 用例标题: 添加文件类型
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：普通文件 + 文件夹 + 压缩包
const FILE_A = 'f1.txt';
const DIR_A = 'd1';
const DIR_FILE = 'd1.txt';
const ZIP_NAME = 'z1.zip';
const ZIP_INNER = 'z1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${DIR_A}' '${TEST_HOME}/Desktop/z1'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799241-添加文件类型', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${DIR_A}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${DIR_A}/${DIR_FILE}'`);
    // 压缩包（CLI 创建，包内含单个文件）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${ZIP_INNER}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${ZIP_INNER}' && rm -f '${ZIP_INNER}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799241-添加文件类型', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件（识别为需要压缩这些文件）
    console.log('===== 步骤 1: 添加普通文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 预期 1: 可以识别为需要压缩这些文件
    await agent.aiAssert(`压缩列表中显示${FILE_A}`);

    // 步骤 2: 再次添加文件夹（压缩时这些文件也被压缩进去）
    console.log('===== 步骤 2: 继续添加文件夹 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(DIR_A);
    await agent.aiTap('打开按钮');
    // 预期 2: 在此基础上继续添加的文件也在压缩列表中
    await agent.aiAssert(`压缩列表中显示${FILE_A}和${DIR_A}`);

    // 步骤 3: 拖拽添加单个压缩文件 → 询问添加还是解压 → 点取消
    console.log('===== 步骤 3: 拖拽压缩包并取消 =====');
    await agent.aiAct(`将桌面上的${ZIP_NAME}压缩文件拖拽到归档管理器窗口中`);
    await agent.aiWaitFor('弹出添加压缩文件到目录或在新窗口中打开的对话框');
    await agent.aiTap('对话框中的取消按钮');
    // 预期 4: 关闭提示框；不添加文件到窗口
    await agent.aiAssert(`压缩列表中显示${FILE_A}和${DIR_A}，未显示${ZIP_NAME}`);

    // 步骤 4: 拖拽压缩包 → 点"添加"按钮
    console.log('===== 步骤 4: 拖拽压缩包并点添加 =====');
    await agent.aiAct(`将桌面上的${ZIP_NAME}压缩文件拖拽到归档管理器窗口中`);
    await agent.aiWaitFor('弹出添加压缩文件到目录或在新窗口中打开的对话框');
    await agent.aiTap('对话框中的添加按钮');
    // 预期 5: 将压缩文件添加到窗口
    await agent.aiAssert(`压缩列表中显示${FILE_A}、${DIR_A}和${ZIP_NAME}`);

    // 步骤 5: 拖拽压缩包 → 点"在新窗口中打开"
    console.log('===== 步骤 5: 拖拽压缩包并在新窗口中打开 =====');
    await agent.aiAct(`将桌面上的${ZIP_NAME}压缩文件拖拽到归档管理器窗口中`);
    await agent.aiWaitFor('弹出添加压缩文件到目录或在新窗口中打开的对话框');
    await agent.aiTap('对话框中的在新窗口中打开按钮');
    // 预期 6: 重新打开一个归档窗口显示该压缩包
    await agent.aiWaitFor(`新窗口显示${ZIP_NAME}的文件列表界面`);
    // CLI 判据：存在两个归档管理器窗口
    const cnt = await system.exec("xdotool search --class deepin-compressor 2>/dev/null | wc -l");
    const n = parseInt(String(cnt?.stdout || '0').trim(), 10);
    if (n < 2) throw new Error(`断言失败：归档管理器窗口数=${n}，应>=2`);
  }, { timeout: 600000, tags: ['1799241', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
