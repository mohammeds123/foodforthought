import ContactForm from '../../components/ContactForm.jsx';

const FIELDS = [
  { name: 'phone', column: 'Phone', label: 'Phone', type: 'tel', maxLength: 15 },
  { name: 'email', column: 'Email', label: 'Email', type: 'email', maxLength: 100 },
  { name: 'street', column: 'Street', label: 'Street', type: 'text', maxLength: 255 },
  { name: 'city', column: 'City', label: 'City', type: 'text', maxLength: 100 },
  { name: 'postalCode', column: 'Postal_Code', label: 'Postal code', type: 'text', maxLength: 10 },
];

export default function ContactPage() {
  return (
    <section>
      <h1>Contact info</h1>
      <ContactForm
        path="/households/me"
        nameColumn="Contact_Name"
        nameLabel="Contact name"
        fields={FIELDS}
      />
    </section>
  );
}
