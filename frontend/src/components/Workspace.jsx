import {useState} from "react";

export function PageHeading({title,children}) {
  return <header className="workspace-heading"><h1>{title}</h1>{children}</header>;
}

export function DataTable({caption,columns,children}) {
  return <div className="data-scroll" tabIndex={0} role="region" aria-label={caption}>
    <table className="data-table"><caption className="visually-hidden">{caption}</caption>
      <thead><tr>{columns.map(column=><th scope="col" key={column}>{column}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

export function PasswordInput({className="",...props}) {
  const [visible,setVisible]=useState(false);
  return <span className={"password-control "+className}>
    <input {...props} type={visible?"text":"password"}/>
    <button type="button" className="utility-button" aria-pressed={visible} aria-label={visible?"Hide password":"Show password"} onClick={()=>setVisible(value=>!value)}>{visible?"Hide":"Show"}</button>
  </span>;
}
