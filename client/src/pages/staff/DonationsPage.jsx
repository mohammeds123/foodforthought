import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useApi } from '../../api/useApi.js';

const today = new Date().toLocaleDateString('en-CA');

const EMPTY_DONATION = {
  donorId: '',
  donationType: 'Food',
  fundAmount: '',
  dateReceived: today,
};

const EMPTY_DONOR = {
  donorName: '',
  donorType: '',
  email: '',
  phone: '',
};

export default function DonationsPage() {
  const { data: donations, error: listError, loading, reload } = useApi('/donations');
  const { data: donors, error: donorsError, reload: reloadDonors } = useApi('/lookups/donors');

  const [donation, setDonation] = useState(EMPTY_DONATION);
  const [donationError, setDonationError] = useState(null);
  const [donationSuccess, setDonationSuccess] = useState(null);
  const [recording, setRecording] = useState(false);

  const [donor, setDonor] = useState(EMPTY_DONOR);
  const [donorError, setDonorError] = useState(null);
  const [donorSuccess, setDonorSuccess] = useState(null);
  const [addingDonor, setAddingDonor] = useState(false);

  const amountVisible = donation.donationType === 'Funds' || donation.donationType === 'Mixed';

  async function recordDonation(event) {
    event.preventDefault();
    setDonationError(null);
    setDonationSuccess(null);
    setRecording(true);
    try {
      await api.post('/donations', {
        donorId: Number(donation.donorId),
        donationType: donation.donationType,
        fundAmount:
          amountVisible && donation.fundAmount !== '' ? Number(donation.fundAmount) : null,
        dateReceived: donation.dateReceived,
      });
      setDonation(EMPTY_DONATION);
      setDonationSuccess('Donation recorded.');
      reload();
    } catch (err) {
      setDonationError(err.message);
    } finally {
      setRecording(false);
    }
  }

  async function addDonor(event) {
    event.preventDefault();
    setDonorError(null);
    setDonorSuccess(null);
    setAddingDonor(true);
    try {
      await api.post('/donors', {
        donorName: donor.donorName,
        donorType: donor.donorType || null,
        email: donor.email || null,
        phone: donor.phone || null,
      });
      setDonor(EMPTY_DONOR);
      setDonorSuccess('Donor added.');
      reloadDonors();
    } catch (err) {
      setDonorError(err.message);
    } finally {
      setAddingDonor(false);
    }
  }

  return (
    <section>
      <h1>Donations</h1>

      <h2>Record donation</h2>
      <form onSubmit={recordDonation}>
        <label>
          Donor
          <select
            value={donation.donorId}
            onChange={(event) => setDonation({ ...donation, donorId: event.target.value })}
            required
          >
            <option value="">Select a donor</option>
            {donors?.map((option) => (
              <option key={option.Donor_ID} value={option.Donor_ID}>
                {option.Donor_Name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select
            value={donation.donationType}
            onChange={(event) => setDonation({ ...donation, donationType: event.target.value })}
          >
            <option value="Food">Food</option>
            <option value="Funds">Funds</option>
            <option value="Mixed">Mixed</option>
          </select>
        </label>
        {amountVisible && (
          <label>
            Fund amount
            <input
              type="number"
              min="0"
              step="0.01"
              value={donation.fundAmount}
              onChange={(event) => setDonation({ ...donation, fundAmount: event.target.value })}
            />
          </label>
        )}
        <label>
          Date received
          <input
            type="date"
            value={donation.dateReceived}
            onChange={(event) => setDonation({ ...donation, dateReceived: event.target.value })}
            required
          />
        </label>
        <button type="submit" disabled={recording}>
          {recording ? 'Recording...' : 'Record donation'}
        </button>
        {donorsError && <p className="error">{donorsError.message}</p>}
        {donationError && <p className="error">{donationError}</p>}
        {donationSuccess && <p className="success">{donationSuccess}</p>}
      </form>

      <h2>Add donor</h2>
      <form onSubmit={addDonor}>
        <label>
          Donor name
          <input
            value={donor.donorName}
            onChange={(event) => setDonor({ ...donor, donorName: event.target.value })}
            maxLength={100}
            required
          />
        </label>
        <label>
          Type
          <input
            value={donor.donorType}
            onChange={(event) => setDonor({ ...donor, donorType: event.target.value })}
            maxLength={50}
            placeholder="Organization, Individual, ..."
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={donor.email}
            onChange={(event) => setDonor({ ...donor, email: event.target.value })}
            maxLength={100}
          />
        </label>
        <label>
          Phone
          <input
            type="tel"
            value={donor.phone}
            onChange={(event) => setDonor({ ...donor, phone: event.target.value })}
            maxLength={15}
          />
        </label>
        <button type="submit" disabled={addingDonor}>
          {addingDonor ? 'Adding...' : 'Add donor'}
        </button>
        {donorError && <p className="error">{donorError}</p>}
        {donorSuccess && <p className="success">{donorSuccess}</p>}
      </form>

      <h2>Recorded donations</h2>
      {listError && <p className="error">{listError.message}</p>}
      {loading && !donations && <p>Loading donations...</p>}
      {donations && donations.length === 0 && <p>No donations recorded yet.</p>}
      {donations && donations.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Date received</th>
              <th>Type</th>
              <th>Fund amount</th>
              <th>Donor</th>
              <th>Recorded by</th>
              <th>Lots</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {donations.map((row) => (
              <tr key={row.Donation_ID}>
                <td>{row.Donation_ID}</td>
                <td>{row.Date_Received ?? '—'}</td>
                <td>{row.Donation_Type ?? '—'}</td>
                <td>{row.Fund_Amount ?? '—'}</td>
                <td>{row.Donor_Name}</td>
                <td>{row.Staff_Name}</td>
                <td>{row.Lot_Count}</td>
                <td>
                  <Link to={`/staff/donations/${row.Donation_ID}`}>View lots</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
