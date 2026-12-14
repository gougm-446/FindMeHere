export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/add/index',
    'pages/my/index',
    'pages/place/index',
    'pages/circle/create/index',
    'pages/circle/detail/index',
    'pages/circle/join/index',
    'pages/user/profile/index',
    'pages/post/detail/index',
  ],
  cloud: true,
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#fafaf9',
    navigationBarTitleText: '圈子私密分享',
    navigationBarTextStyle: 'black',
  },
  tabBar: {
    custom: true,
    color: '#a8a29e',
    selectedColor: '#1c1917',
    backgroundColor: '#ffffff',
    borderStyle: 'white',
    list: [
      { pagePath: 'pages/index/index', text: '发现' },
      { pagePath: 'pages/add/index', text: '发布' },
      { pagePath: 'pages/my/index', text: '我的' },
    ],
  },
})

