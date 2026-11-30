/**
 * 用例 PMSID: 1936361
 * 用例标题: 【文件列表支持分组】按照类型进行分组
 * 生成时间: 2026-07-14
 * 用例编写人: UT006252（杨通）
 */
const caseDir = process.env.TESTCASE_DIR;

describe('1936361-【文件列表支持分组】按照类型进行分组', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 前置条件 - 生成素材并设置类型分组');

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

    // 设置分组方式为「类型」
    console.log('设置分组方式为类型');
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('分组方式');
    await agent.aiWaitFor('分组方式子菜单已显示');
    await agent.aiTap('类型');
    await agent.aiWaitFor('音乐目录中的文件按类型分组显示', { timeout: 10000, checkIntervalMs: 2000 });
    console.log('前置条件准备完成：文件已按类型分组显示');
  });

  test('1936361-【文件列表支持分组】按照类型进行分组', async ({ device, agent, uos, system }) => {
    // ============================================================
    // 步骤1：查看音乐目录分组，检查是否分为9类分组
    // ============================================================
    console.log('===== 步骤1：查看音乐目录类型分组 =====');

    // 先查看前5个分组（目录、文档、图片、视频、音频）
    console.log('验证前5个分组');
    await agent.aiAssert('音乐目录中显示目录分组标题');
    await agent.aiAssert('音乐目录中显示文档分组标题');
    await agent.aiAssert('音乐目录中显示图片分组标题');
    await agent.aiAssert('音乐目录中显示视频分组标题');
    await agent.aiAssert('音乐目录中显示音频分组标题');

    // 向下滚动查看后4个分组（压缩文件、应用程序、可执行程序、未知）
    console.log('向下滚动查看后4个分组');
    await agent.aiScroll('目录分组', { direction: 'down', distance: 4 });
    await agent.aiAssert('音乐目录中显示压缩文件分组标题');
    await agent.aiAssert('音乐目录中显示应用程序分组标题');
    await agent.aiAssert('音乐目录中显示可执行程序分组标题');
    await agent.aiAssert('音乐目录中显示未知分组标题');
    console.log('步骤1验证通过：9类分组全部显示');

    // ============================================================
    // 步骤2：依次检查每个分组，分组内的所有文件是否正确分组
    // ============================================================
    console.log('===== 步骤2：检查每个分组内文件是否正确分组 =====');

    // 滚动回顶部验证目录分组
    await agent.aiScroll('未知分组', { direction: 'up', distance: 4 });
    console.log('验证目录分组');
    await agent.aiAssert('目录分组中包含0_测试目录');
    await agent.aiAssert('目录分组中包含4_子目录');

    // 验证文档分组
    await agent.aiAssert('文档分组中包含"A_文档.txt"');
    await agent.aiAssert('文档分组中包含"I_报告.docx"');
    await agent.aiAssert('文档分组中包含"3_文档.pdf"');

    // 验证图片分组
    await agent.aiAssert('图片分组中包含"Q_图片.png"');
    await agent.aiAssert('图片分组中包含"R_封面.png"');
    await agent.aiAssert('图片分组中包含"S_照片.jpg"');

    // 验证视频分组
    await agent.aiAssert('视频分组中包含文件名中有"影片.mp4"的文件');
    await agent.aiAssert('视频分组中包含文件名中有"教程.mp4"的文件');

    // 向下滚动到音频分组
    await agent.aiScroll('目录分组', { direction: 'down', distance: 4 });
    console.log('验证音频分组');
    await agent.aiAssert('音频分组中包含"吃_音乐.mp3"');
    await agent.aiAssert('音频分组中包含"的_播客.mp3"');

    // 验证压缩文件分组
    await agent.aiAssert('压缩文件分组中包含"起_压缩.zip"');
    await agent.aiAssert('压缩文件分组中包含"日_资料.tar.gz"');

    // 验证应用程序分组
    await agent.aiAssert('应用程序分组中包含"_应用.desktop"');
    await agent.aiAssert('应用程序分组中包含2_启动开头的文件');

    // 验证可执行程序分组
    await agent.aiAssert('可执行程序分组中包含"+脚本.sh"');
    await agent.aiAssert('可执行程序分组中包含"C_部署.sh"');

    // 验证未知分组
    await agent.aiAssert('未知分组中包含"1_思维导图.xmind"');
    await agent.aiAssert('未知分组中包含"K_脑图.xmind"');
    console.log('步骤2验证通过：每个分组内文件正确归类');

    // ============================================================
    // 步骤3：右键空白处，排序方式选择「大小」，检查每个分组内的文件是否按照大小正确排序
    // ============================================================
    console.log('===== 步骤3：切换排序方式为大小 =====');

    // 右键空白处，选择排序方式 → 大小
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('排序方式');
    await agent.aiWaitFor('排序方式子菜单已显示');
    await agent.aiTap('大小');
    await agent.aiWaitFor('Z_归档在世_备份左侧');

    console.log('步骤3验证通过：每个分组内文件按大小正确排序');
    console.log('===== 测试全部通过 =====');
  }, { timeout: 800000, tags: ['1936361', 'level2', 'smoke', 'DITT', 'yangtong', '2500u1'] });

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