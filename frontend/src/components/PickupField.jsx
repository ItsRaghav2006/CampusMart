import { useQuery } from "../api/useQuery";

export default function PickupField({value,onChange}) {
  const {data:locations} = useQuery("/orders/locations");
  const names = [...new Set([value,...(locations || []).map(p=>p.name),"Library Entrance","Main Canteen"].filter(Boolean))];
  return <div className="form-group"><label htmlFor="listing-pickup">Meeting Location</label>
    <select id="listing-pickup" name="meeting_location" required value={value} onChange={onChange}>
      <option value="">Choose a public pickup location</option>
      {names.map(name=><option key={name}>{name}</option>)}
    </select>
  </div>;
}
