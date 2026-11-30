/**
 * 用例 PMSID: 1815945
 * 用例标题: 长文件名功能 - 发送到桌面
 * 生成时间: 2026-10-20 19:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1815945-长文件名功能 - 发送到桌面', () => {

  const USERNAME = process.env.TEST_USERNAME;
  const CASEDIR = process.env.TESTCASE_DIR;

  const home_dir = `/home/${USERNAME}`;
  const work_dir = `${home_dir}/Documents`;
  const desktop_dir = `${home_dir}/Desktop`;

  const source_pic = `${CASEDIR}midscene_dde_file_manager/resources/test_res/20150826145233628.jpg`;

  // 较长文件名（未超过文件名长度上限，可正常发送到桌面）
  const long_name = '长文件名功能测试文件'.repeat(5);
  const test_file = `${long_name}.jpg`;

  // 满 255 个字符数的超长文件名（发送到桌面应失败，提示文件名过长）
  const max_name = '满'.repeat(255);
  const max_test_file = max_name;

  async function showDesktop(device, agent, shown = true) {
    let is_shown = await agent.aiBoolean('当前窗口是桌面窗口, 应用窗口都已经最小化或者关闭');
    if (is_shown !== shown) {
      await device.pressKey('Super', 'D');
    }
    if (shown) {
      await agent.aiWaitFor('当前窗口是桌面窗口, 应用窗口都已经最小化或者关闭');
    } else {
      await agent.aiWaitFor('正常显示已打开的应用窗口');
    }
  }

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await showDesktop(device, agent);

    const {
      enableLongFileName,
      clearEnvironment,
    } = await import(`${CASEDIR}midscene_dde_file_manager/common/common.ts`);

    // 准备步骤: 开启长文件名功能
    console.log('准备步骤：开启长文件名功能');
    await enableLongFileName(device, agent, system);

    // 准备步骤: 清理环境
    console.log('准备步骤：清理环境');
    await clearEnvironment(system);

    // 准备步骤: 关闭可能残留的文件管理器
    console.log('准备步骤：关闭可能残留的文件管理器');
    // await closeFileManager(system);
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤: 回到桌面
    console.log('准备步骤：回到桌面');
    await showDesktop(device, agent);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');

    // 准备步骤: 清理可能存在的测试文件与桌面链接
    console.log('准备步骤：清理可能存在的测试文件与桌面链接');
    await system.exec(`rm -rf "${work_dir}/${test_file}" "${work_dir}/${max_test_file}" || true`);
    await system.exec(`find "${desktop_dir}" -maxdepth 1 -name "*长文件名*" -delete 2>/dev/null || true`);

    // 准备步骤: 在库目录(文档)创建长文件名测试文件
    console.log('准备步骤：在库目录创建长文件名测试文件');
    await system.exec(`cp "${source_pic}" "${work_dir}/${test_file}"`);
    await system.exec(`cp "${source_pic}" "${work_dir}/${max_test_file}"`);

    // 准备步骤: 打开文件管理器并进入文档目录
    console.log('准备步骤：打开文件管理器并进入文档目录');
    await system.exec(`dde-file-manager ${work_dir}`);
    await agent.aiWaitFor('文件管理器窗口已打开文档目录');
  });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');

    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager || true');

    // 清理步骤: 关闭打开的文件
    console.log("清理步骤: 关闭打开的文件");
    await system.exec(`ps aux | grep -i "${long_name}" | grep -v grep | awk '{print $2}' | xargs --no-run-if-empty kill -15`)

    // 清理步骤: 清理测试文件与桌面链接
    console.log('清理步骤：清理测试文件与桌面链接');
    await system.exec(`rm -rf "${work_dir}/${test_file}" "${work_dir}/${max_test_file}" || true`);
    await system.exec(`find "${desktop_dir}" -maxdepth 1 -name "*长文件名*" -delete 2>/dev/null || true`);

    // 清理步骤: 回到桌面
    console.log('清理步骤：回到桌面');
    // await uos.showDesktop();
    await showDesktop(device, agent);
  });

  afterAll(async ({ device, agent, uos, system }) => {
    console.log('5. afterAll: 清理测试套件');

    // 清理步骤: 关闭所有文件管理器窗口
    console.log('清理步骤：关闭所有文件管理器窗口');
    await system.exec('killall -15 dde-file-manager || true');

    // 清理步骤: 清理测试文件与桌面链接
    console.log('清理步骤：清理测试文件与桌面链接');
    await system.exec(`rm -rf "${work_dir}/${test_file}" "${work_dir}/${max_test_file}" || true`);
    await system.exec(`find "${desktop_dir}" -maxdepth 1 -name "*长文件名*" -delete 2>/dev/null || true`);

    // 清理步骤: 回到桌面
    console.log('清理步骤：回到桌面');
    // await uos.showDesktop();
    await showDesktop(device, agent);
  });

  test('1815945-长文件名功能 - 发送到桌面', async ({ device, agent, uos, system }) => {

    // 步骤 1: 库目录中选择长文件名的文件，发送到桌面
    console.log('步骤 1：库目录中选择长文件名的文件，发送到桌面');
    await agent.aiTap(`文档目录中文件名为"${test_file}"的长文件名文件`);
    await agent.aiRightClick(`文档目录中文件名为"${test_file}"的长文件名文件`);
    await agent.aiWaitFor('右键菜单加载完成');
    await agent.aiTap('右键菜单中的"发送到"选项', { deepThink: true });
    await agent.aiTap('右键菜单中的"发送到桌面"选项');
    // 预期 1: 桌面链接生成成功
    console.log('预期 1：桌面链接生成成功');
    // await uos.showDesktop();
    await showDesktop(device, agent);
    await agent.aiWaitFor(`桌面上有名为"${long_name.slice(0,5)}···方式${test_file.slice(-4)}"的文件`);

    // 步骤 2: 库目录中选择满255个字符数的长文件名文件，发送到桌面
    console.log('步骤 2：库目录中选择满255个字符数的长文件名文件，发送到桌面');
    await system.exec(`dde-file-manager ${work_dir}`);
    await agent.aiWaitFor('文件管理器窗口已打开文档目录');
    await agent.aiTap(`文档目录中文件名为"${max_test_file}"的超长文件名文件`);
    await agent.aiRightClick(`文档目录中文件名为"${max_test_file}"的超长文件名文件`);
    await agent.aiWaitFor('右键菜单加载完成');
    await agent.aiTap('右键菜单中的"发送到"选项', { deepThink: true });
    await agent.aiTap('右键菜单中的"发送到桌面"选项');
    // 预期 2: 发送到桌面失败，提示文件名过长
    console.log('预期 2：发送到桌面失败，提示文件名过长');
    await agent.aiWaitFor('弹出了弹窗, 标题为“链接文件错误”，提示内容为“文件名无效或含有无效字符”');
    await agent.aiAssert('弹出了弹窗, 标题为“链接文件错误”，提示内容为“文件名无效或含有无效字符”');
    await agent.aiTap('提示弹窗右上角的关闭按钮X');

    // 步骤 3: 桌面双击新建的链接，检查是否打开正常
    console.log('步骤 3：桌面双击新建的链接，检查是否打开正常');
    await agent.aiTap('文件管理器窗口右上角的关闭按钮X');
    // await uos.showDesktop();
    await showDesktop(device, agent);
    // await device.pressKey('F5');
    await agent.aiDoubleClick(`桌面上有名为"${long_name.slice(0,5)}···方式${test_file.slice(-4)}"的文件`);
    // 预期 3: 链接打开正常
    console.log('预期 3：链接打开正常');
    await agent.aiWaitFor('已打开链接指向的文件，显示链接内容正常');

  }, { timeout: 600000, tags: ['1815945', 'level3', 'DITT', 'youwei', 'long file name', 'send to desktop'] });
});
