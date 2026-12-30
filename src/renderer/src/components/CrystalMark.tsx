// 原创等轴测晶簇。纯矢量图形，不依赖游戏客户端或在线资源。
export default function CrystalMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true" focusable="false">
      <path fill="#d5ceff" d="M6 63 48 42l42 21-42 22z" />
      <path fill="#917be4" d="m6 63 42 22v8L6 71z" />
      <path fill="#5443a2" d="M90 63 48 85v8l42-22z" />
      <path fill="#7660d7" d="M29 31 48 4l18 27v31L48 73 29 62z" />
      <path fill="#b2a3ff" d="m29 31 19 9v33L29 62z" />
      <path fill="#eeeaff" d="m29 31 19-27v36z" />
      <path fill="#d1c7ff" d="m48 4 18 27-18 9z" />
      <path fill="#6047ba" d="M48 40 66 31 48 73z" />
      <path fill="#34b7ad" d="m12 48 7-14 14 8 9 24-10 8-13-6z" />
      <path fill="#a6f1ed" d="m12 48 7-14 4 16z" />
      <path fill="#66d8cd" d="m12 48 11 2 9 24-13-6z" />
      <path fill="#a698ff" d="m57 65 7-18 18-10 2 20-9 14-17 5z" />
      <path fill="#e1dbff" d="m64 47 18-10-10 20z" />
      <path fill="#5845bc" d="m72 57 12 0-9 14-17 5z" />
      <path stroke="#fff" strokeWidth="2" strokeLinecap="round" d="M35 40v13m0 5v1m34-40h10m-5-5v10" />
    </svg>
  )
}
