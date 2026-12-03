/**
 * 用例 PMSID: 1799115
 * 用例标题: 压缩包中的压缩文件中追加文件
 * 生成时间: 2026-11-25 10:55:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：Aouter.zip 内包含 Binner.zip，Binner.zip 内包含 f2.txt
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_INNER = 'Binner.zip';
const ZIP_OUTER = 'Aouter.zip';
const VERIFY_DIR = `${TEST_HOME}/.cache/vfy115`;

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ZIP_INNER}' '${TEST_HOME}/Desktop/${ZIP_OUTER}'`);
    await system.exec(`rm -rf '${VERIFY_DIR}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799115-压缩包中的压缩文件中追加文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：Aouter.zip 中包含 Binner.zip
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_INNER}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_OUTER}' '${TEST_HOME}/Desktop/${ZIP_INNER}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799115-压缩包中的压缩文件中追加文件', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开Aouter.zip，双击其中的Binner.zip，弹出B压缩包中的文件列表
    console.log('===== 步骤 1: 打开外层压缩包并双击内层压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_OUTER);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`文件列表中显示${ZIP_INNER}`);
    await agent.aiDoubleClick(ZIP_INNER);
    await agent.aiWaitFor(`显示${ZIP_INNER}中的文件列表`);
    await agent.aiAssert(`文件列表中显示${FILE_B}`);

    // 步骤 2: 通过"+"追加文件，完成B压缩包中的文件追加
    console.log('===== 步骤 2: 向内层压缩包追加文件 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 实测：点打开后应用先弹"将文件添加到当前压缩包"确认框，点确定才真正追加
    await agent.aiWaitFor('弹出将文件添加到当前压缩包的确认对话框');
    await agent.aiTap('对话框中的确定按钮');
    await agent.aiAssert(`文件列表中显示${FILE_A}和${FILE_B}`);

    // 预期 2: 返回列表时提示"更新归档 Aouter.zip 中的文件 Binner.zip？"。实测点"确定"
    // 完成追加后提示立即弹出，无需点返回；实际文案为"文件"Binner.zip"已修改，
    // 是否将此修改更新到压缩包？"（取消/更新），与 PMS 引文略有差异，按实际文案定位
    console.log('===== 预期: 弹出更新提示，点击更新 =====');
    await agent.aiWaitFor('弹出文件已修改、是否将此修改更新到压缩包的提示对话框');
    await agent.aiTap('对话框中的更新按钮');
    await agent.aiAssert(`归档管理器显示${ZIP_OUTER}的文件列表界面`);

    // CLI 判据：外层包中的内层包已包含追加的文件
    let ok = false;
    let listing = '';
    for (let i = 0; i < 5; i++) {
      await system.exec('sleep 2');
      await system.exec(`rm -rf '${VERIFY_DIR}' && unzip -q -o '${TEST_HOME}/Desktop/${ZIP_OUTER}' -d '${VERIFY_DIR}'`);
      const lst = await system.exec(`unzip -l '${VERIFY_DIR}/${ZIP_INNER}'`);
      listing = String(lst?.stdout || '');
      if (new RegExp(FILE_A).test(listing) && new RegExp(FILE_B).test(listing)) { ok = true; break; }
    }
    if (!ok) throw new Error(`断言失败：更新后内层压缩包未包含追加文件，实际清单：${listing.slice(0, 300)}`);
  }, { timeout: 600000, tags: ['1799115', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
