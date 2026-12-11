/**
 * 用例 PMSID: 1939305
 * 用例标题: 水印配置-3D特效-自定义内容 
 * 生成时间: 2026-08-11
 * 用例编写人: UT003620（孙翠）
 */

describe('1939305-水印配置-3D特效-自定义内容', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
        await uos.setWindowEffect("最佳视觉");

        const password = process.env.TEST_PASSWORD;

        // 前置1：安装 qdbus-qt6
        const result1 = await system.exec(`echo "${password}" | sudo -S apt install -y qdbus-qt6`, 180000);
        assertTrue(result1.success, `安装qdbus-qt6失败: ${result1.stderr}`);

        // 前置2：修改水印白名单配置，添加 qdbus 和 python3.12
        await system.exec('mkdir -p ~/.config');
        await system.exec(`
    if [ ! -f ~/.config/kwatermark ]; then
    cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore
    EOF
    fi
    `);
        // 强制写入包含 qdbus 和 python3.12 的白名单
        await system.exec(`cat > ~/.config/kwatermark << 'EOF'
    [whitelist]
    names=kwin_x11 kwin_wayland dcmc-session dcmc-guard udcp-backup-restore qdbus python3.12
    EOF
    `);
        const configResult = await system.exec('cat ~/.config/kwatermark');
        console.log('水印配置内容:', configResult.stdout);
        assertTrue(configResult.stdout.includes('qdbus'), '白名单配置应包含qdbus');
        assertTrue(configResult.stdout.includes('python3.12'), '白名单配置应包含python3.12');

    });

    beforeEach(async ({ device, agent }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1939305-  水印配置-3D特效-自定义内容 ', async ({ device, agent, uos, system }) => {
        // 步骤1：调用水印接口：入参设置【自定义内容】-custom_content字段为空
        console.log('步骤1:调用水印接口：调用水印接口：入参设置【自定义内容】-custom_content字段为空');
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"","index":3},"current_time_display":{"status":false,"index":4},"font_size":11,"font_color":"#000000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":false,"content":"zy","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);

        // 期望：屏幕显示水印
        await agent.aiAssert(`屏幕显示水印为空，不包括桌面上面的试用期水印`, '水印未正确显示');

        // 步骤2：调用水印接口：入参设置【自定义内容】-custom_content字段为a/好/#
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"a/好/#","index":3},"current_time_display":{"status":false,"index":4},"font_size":11,"font_color":"#000000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":false,"content":"zy","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);
        await agent.aiAssert(`屏幕显示水印，水印内容为"a/好/#"`, '水印未正确显示');

        // 步骤3：调调用水印接口：入参设置【自定义内容】-custom_content字段共有64个字符
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1","index":3},"current_time_display":{"status":false,"index":4},"font_size":11,"font_color":"#000000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":false,"content":"zy","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);
        await agent.aiAssert(`屏幕显示水印，水印内容为"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1"`, '水印未正确显示');

        // 步骤4：调用水印接口：入参设置【自定义内容】-custom_content字段共有65个字符
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"aaaaaaaaaabbbbbbbbbbccccccccccddddddddddeeeeeeeeeeffffffffffabcde","index":3},"current_time_display":{"status":false,"index":4},"font_size":11,"font_color":"#000000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":false,"content":"zy","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);
        await agent.aiAssert(`屏幕显示水印，水印内容为"aaaaaaaaaabbbbbbbbbbccccccccccddddddddddeeeeeeeeeeffffffffffabcde"`, '水印未正确显示');

        // 步骤5：调用水印接口：入参设置【自定义内容】-custom_content字段为藏语（系统语言为中文简体）
        await system.exec(`/usr/lib/qt6/bin/qdbus --literal com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":true,"custom_display":{"status":true,"content":"ཚེ་རིང་（扎西德勒）","index":3},"current_time_display":{"status":false,"index":4},"font_size":11,"font_color":"#000000","transparency":50,"density_grade":15,"format":1,"username_display":{"status":false,"content":"zy","index":2},"hostname_display":{"status":false,"content":"uos","index":0},"terminal_alias_display":{"status":false,"content":"terminal","index":6},"ip_address_display":{"status":false,"content":"10.10.7.179","index":1},"mac_address_display":{"status":false,"content":"AB:CD:34","index":5}}'`);
        // 说明：AI对藏文OCR识别能力弱，曾对"ཚེ་རིང་"是否与"扎西德勒"对应陷入长思考，
        // 导致输出不含data-json（XML parse error），故改为验证水印正常显示且包含中文"扎西德勒"
        await agent.aiAssert(`屏幕显示水印，水印中显示"扎西德勒"文字内容`, '水印未正确显示');


    }, { timeout: 1800000, tags: ['1939305', 'level2', 'professional_1060', 'screen_watermark'] });

    afterEach(async ({ device, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 后置条件：尝试关闭水印
        await system.exec(`/usr/lib/qt6/bin/qdbus com.deepin.watermark /com/deepin/watermark com.deepin.watermark.setScreenWatermark '{"status":false}' 2>/dev/null || true`);
        await uos.showDesktop();
    });
});