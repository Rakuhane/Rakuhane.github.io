// 网站的基本信息：名称、头像、纪念日、首页文案都在这里修改。
// 修改后提交并推送到 GitHub，Actions 会自动重新构建并部署。
export const site = {
  // 网站名称（首页大标题）
  title: '拾光',
  // 网站副标题
  subtitle: '我们的私人纪念册',
  // 首页顶部的小字
  eyebrow: 'TWO OF US',
  // 首页介绍区的小标题与文案
  introEyebrow: 'ABOUT US',
  introTitle: '把一起走过的日子，收进这间小小的房间。',
  introText: '这里没有访客统计，也没有复杂的功能。只有照片、文字，和一些不想忘记的时刻。',
  // 两个人的相识纪念日（YYYY-MM-DD），首页据此计算“相识至今”的天数
  anniversary: '2025-10-07',
  anniversaryNote: '我们开始的地方',
  // 首页背景图（相对 public/ 的路径）
  cover: 'images/optimized/cover/cover.webp',
  // 首页的一句说明
  heroNote: '把一起走过的日子，收进这间小小的房间。',
  // 两个人：name 显示名，avatar 头像路径
  people: [
    {
      name: '小满',
      avatar: 'images/optimized/avatars/a.webp',
    },
    {
      name: '阿野',
      avatar: 'images/optimized/avatars/b.webp',
    },
  ],
  // 页脚文案
  footerNote: '这里只属于我们两个人。',
};
