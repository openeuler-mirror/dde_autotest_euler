/**
 * 用例 PMSID: 1936357
 * 用例标题: 【文件列表支持分组】按照修改/创建时间进行分组
 * 生成时间: 2026-07-20
 * 用例编写人: UT006252（杨通）
 */
const caseDir = process.env.TESTCASE_DIR;

describe('1936357-【文件列表支持分组】按照修改/创建时间进行分组', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 前置条件 - 生成素材');

    const { clearEnvironment, closeFileManager, createGroupedFileListTestFiles } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 关闭文管并清理环境
    await closeFileManager(system);
    await clearEnvironment(system);

    // 打开文件管理器
    await uos.openApp('文件管理器', 3000, 20000, true);
    await agent.aiWaitFor('文件管理器界面已显示');

    // 在音乐目录创建分组测试文件
    console.log('创建分组测试文件');
    const musicDir = `/home/$USER/Music`;
    await createGroupedFileListTestFiles(system, musicDir);

    // 进入音乐目录
    await agent.aiTap('文件管理器左侧栏的音乐目录');
    await agent.aiWaitFor('音乐目录已打开', { timeout: 5000 });
  });

  test('1936357-【文件列表支持分组】按照修改/创建时间进行分组', async ({ device, agent, uos, system }) => {
    // ============================================================
    // 步骤1：右键空白处，分组方式选择"修改时间"，检查4类分组
    // ============================================================
    console.log('===== 步骤1：设置分组方式为修改时间，检查4类分组 =====');

    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('分组方式');
    await agent.aiWaitFor('分组方式子菜单已显示');
    await agent.aiTap('修改时间');
    await agent.aiWaitFor('文件已按修改时间分组显示', { timeout: 10000, checkIntervalMs: 2000 });

    console.log('预期1：分为4类分组，分组依次显示为：今天、昨天、过去30天、更早');
    await agent.aiAssert('音乐目录中显示今天分组标题');
    await agent.aiAssert('音乐目录中显示昨天分组标题');
    await agent.aiAssert('音乐目录中显示过去30天分组标题');
    await agent.aiAssert('音乐目录中显示更早分组标题');
    console.log('步骤1验证通过：4类分组显示正确');

    // ============================================================
    // 步骤2：依次检查每个分组，分组内的文件是否显示正确
    // ============================================================
    console.log('===== 步骤2：检查每个分组内文件是否正确分组 =====');

    console.log('验证今天分组 - 选取文件A_文档.txt(修改时间: today)');
    await agent.aiAssert('音乐目录的今天分组中显示A_文档.txt文件');

    console.log('验证昨天分组 - 选取文件I_报告.docx(修改时间: 1 day ago)');
    await agent.aiAssert('音乐目录的昨天分组中显示I_报告.docx文件');

    console.log('验证过去30天分组 - 选取文件a_笔记.txt(修改时间: 7 days ago)');
    await agent.aiAssert('音乐目录的过去30天分组中显示a_笔记.txt文件');

    console.log('验证更早分组 - 选取文件S_照片.jpg(修改时间: 3 years ago)');
    await agent.aiAssert('音乐目录的更早分组中显示S_照片.jpg文件');
    console.log('步骤2验证通过：每个分组内文件正确分组');

    // ============================================================
    // 步骤3：右键空白处，分组方式选择"创建时间"，检查4类分组
    // ============================================================
    console.log('===== 步骤3：设置分组方式为创建时间，检查4类分组 =====');

    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('分组方式');
    await agent.aiWaitFor('分组方式子菜单已显示');
    await agent.aiTap('创建时间');
    await agent.aiWaitFor('文件已按创建时间分组显示', { timeout: 10000, checkIntervalMs: 2000 });

    console.log('预期3：分为4类分组，分组依次显示为：今天、昨天、过去30天、更早');
    await agent.aiAssert('音乐目录中显示今天分组标题');
    await agent.aiAssert('音乐目录中显示昨天分组标题');
    await agent.aiAssert('音乐目录中显示过去30天分组标题');
    await agent.aiAssert('音乐目录中显示更早分组标题');
    console.log('步骤3验证通过：4类分组显示正确');

    // ============================================================
    // 步骤4：依次检查每个分组，分组内的所有文件是否正确分组
    // ============================================================
    console.log('===== 步骤4：检查每个分组内文件是否正确分组 =====');

    console.log('验证今天分组 - 选取文件A_文档.txt(创建时间: today)');
    await agent.aiAssert('音乐目录的今天分组中显示A_文档.txt文件');

    console.log('验证昨天分组 - 选取文件I_报告.docx(创建时间: 1 day ago)');
    await agent.aiAssert('音乐目录的昨天分组中显示I_报告.docx文件');

    console.log('验证过去30天分组 - 选取文件a_笔记.txt(创建时间: 7 days ago)');
    await agent.aiAssert('音乐目录的过去30天分组中显示a_笔记.txt文件');

    console.log('验证更早分组 - 选取文件S_照片.jpg(创建时间: 3 years ago)');
    await agent.aiAssert('音乐目录的更早分组中显示S_照片.jpg文件');

    console.log('步骤4验证通过：每个分组内文件正确分组');
    console.log('===== 测试全部通过 =====');
  }, { timeout: 800000, tags: ['1936357', 'level2', 'smoke', 'DITT', 'yangtong', '2500u1'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('5. afterAll: 清理测试套件');

    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 清理音乐目录中的测试文件
    console.log('清理步骤: 删除音乐目录中的测试文件');
    await system.exec('rm -rf /home/$USER/Music/0_测试目录 /home/$USER/Music/4_子目录', 500);
    await system.exec(
      `rm -f ` +
      `/home/$USER/Music/A_文档.txt /home/$USER/Music/I_报告.docx /home/$USER/Music/a_笔记.txt /home/$USER/Music/3_文档.pdf ` +
      `/home/$USER/Music/Q_图片.png /home/$USER/Music/i_截图.png /home/$USER/Music/L_壁纸.bmp /home/$USER/Music/R_封面.png /home/$USER/Music/S_照片.jpg ` +
      `/home/$USER/Music/啊_影片.mp4 /home/$USER/Music/吧_教程.mp4 /home/$USER/Music/q_演示.avi /home/$USER/Music/测_演示.avi ` +
      `/home/$USER/Music/吃_音乐.mp3 /home/$USER/Music/的_播客.mp3 /home/$USER/Music/发_采样.wav /home/$USER/Music/m_铃声.mp3 ` +
      `/home/$USER/Music/起_压缩.zip /home/$USER/Music/日_资料.tar.gz /home/$USER/Music/世_备份.7z /home/$USER/Music/z_归档.rar ` +
      `/home/$USER/Music/_应用.desktop /home/$USER/Music/2_启动器.desktop ` +
      `/home/$USER/Music/+脚本.sh /home/$USER/Music/C_部署.sh /home/$USER/Music/g_安装.sh ` +
      `/home/$USER/Music/1_思维导图.xmind /home/$USER/Music/K_脑图.xmind /home/$USER/Music/B_表格.et /home/$USER/Music/D_手册.et /home/$USER/Music/p_数据.et ` +
      `/home/$USER/Music/J_笔记.txt /home/$USER/Music/h_草稿.txt`,
      500
    );

    await device.pressKey('Esc');
    await closeFileManager(system);
    await clearEnvironment(system);
  });
});
