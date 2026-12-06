export function Placeholder({ title, text }: { title: string; text: string }) {
  return <div className="page"><h2>{title}</h2><div className="card"><p className="muted">{text}</p></div></div>
}
