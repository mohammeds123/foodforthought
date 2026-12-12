import ContactForm from '../../components/ContactForm.jsx';

const FIELDS = [
  { name: 'phone', column: 'Phone', label: 'Phone', type: 'tel', maxLength: 15 },
  { name: 'email', column: 'Email', label: 'Email', type: 'email', maxLength: 100 },
];

export default function ContactPage() {
  return (
    <section>
      <h1>Contact info</h1>
      <ContactForm
        path="/donors/me"
        nameColumn="Donor_Name"
        nameLabel="Donor name"
        fields={FIELDS}
      />
    </section>
  );
}
