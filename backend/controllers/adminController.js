const db = require('../config/db');

async function listUsers(_req, res) {
    try {
        const [rows] = await db.execute("SELECT user_id,full_name,email,mobile,role,account_status,created_at FROM users ORDER BY created_at DESC");
        res.json(rows)
    }
    catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not load users' })
    }
}
async function listElections(_req, res) {
    try {
        const [rows] = await db.execute(`SELECT e.*,u.full_name AS creator_name,(SELECT COUNT(*) FROM candidates c WHERE c.election_id=e.election_id) candidate_count,(SELECT COUNT(*) FROM votes v WHERE v.election_id=e.election_id) vote_count FROM elections e JOIN users u ON u.user_id=e.created_by ORDER BY e.created_at DESC`);
        res.json(rows)
    } catch (e) {
        console.error(e); res.status(500).json({ message: 'Could not load elections' })
    }
}
async function createElection(req, res) {
    try {
        const { election_name, description, start_time, end_time } = req.body;
        if (!election_name || !start_time || !end_time || !Number.isFinite(new Date(start_time).getTime()) || !Number.isFinite(new Date(end_time).getTime()) || new Date(end_time) <= new Date(start_time))
            return res.status(400).json({ message: 'Provide an election name and valid start/end times' }); const [r] = await db.execute(`INSERT INTO elections(election_name,description,start_time,end_time,election_status,created_by) VALUES(?,?,?,?, 'SCHEDULED',?)`, [election_name.trim(), description || null, start_time, end_time, req.user.user_id]); res.status(201).json({ message: 'Election created. Add candidates and assign voter eligibility next.', election_id: r.insertId })
    } catch (e) { console.error(e); res.status(500).json({ message: 'Could not create election' }) }
}
async function updateElectionStatus(req, res) {
    const id = Number(req.params.electionId),
        { election_status } = req.body; const allowed = ['DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED'];
    if (!Number.isInteger(id) || !allowed.includes(election_status))
        return res.status(400).json({ message: 'Invalid election or status' });
    try {
        const [r] = await db.execute('UPDATE elections SET election_status=? WHERE election_id=?', [election_status, id]);
        if (!r.affectedRows) return res.status(404).json({ message: 'Election not found' });
        res.json({ message: `Election status updated to ${election_status}` })
    }
    catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not update election status' })
    }
}
async function listParties(_req, res) {
    try {
        const [r] = await db.execute('SELECT party_id,party_name,party_symbol FROM parties ORDER BY party_name');
        res.json(r)
    }
    catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not load parties' })
    }
}
async function createParty(req, res) {
    const { party_name, party_symbol, party_description } = req.body;
    if (!party_name?.trim()) return res.status(400).json({ message: 'Party name is required' });
    try {
        const [r] = await db.execute('INSERT INTO parties(party_name,party_symbol,party_description) VALUES(?,?,?)',
            [party_name.trim(),
            party_symbol || null,
            party_description || null]);
        res.status(201).json({ message: 'Party created', party_id: r.insertId })
    }
    catch (e) {
        if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Party already exists' });
        console.error(e);
        res.status(500).json({ message: 'Could not create party' })
    }
}
async function createCandidate(req, res) {
    const electionId = Number(req.params.electionId);
    const { candidate_name, candidate_description, party_id } = req.body;
    if (!Number.isInteger(electionId) || !candidate_name?.trim()) return res.status(400).json({ message: 'Election and candidate name are required' });
    try {
        const [e] = await db.execute('SELECT election_id,election_status FROM elections WHERE election_id=?', [electionId]);
        if (!e.length) return res.status(404).json({ message: 'Election not found' });
        if (['COMPLETED', 'CANCELLED'].includes(e[0].election_status)) return res.status(400).json({ message: 'Cannot add candidates to a completed/cancelled election' });
        const pid = party_id ? Number(party_id) : null;
        const [r] = await db.execute('INSERT INTO candidates(election_id,party_id,candidate_name,candidate_description) VALUES(?,?,?,?)', [electionId, pid, candidate_name.trim(), candidate_description || null]);
        res.status(201).json({ message: 'Candidate added', candidate_id: r.insertId })
    }
    catch (e) {
        if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'This party already has a candidate in this election' });
        console.error(e);
        res.status(500).json({ message: 'Could not add candidate' })
    }
}
async function assignEligibility(req, res) {
    const electionId = Number(req.params.electionId);
    const { voter_ids } = req.body;
    try {
        const [e] = await db.execute('SELECT election_id FROM elections WHERE election_id=?', [electionId]);
        if (!e.length) return res.status(404).json({ message: 'Election not found' });
        let ids;
        if (Array.isArray(voter_ids)) {
            ids = [...new Set(voter_ids.map(Number).filter(n => Number.isInteger(n) && n > 0))]
        } else {
            const [voters] = await db.execute("SELECT user_id FROM users WHERE role='VOTER' AND account_status='ACTIVE'");
            ids = voters.map(v => v.user_id)
        } if (!ids.length) return res.status(400).json({ message: 'No voter IDs supplied/found' });
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            for (const voterId of ids) { await conn.execute("INSERT INTO election_eligibility(election_id,voter_id,eligibility_status) SELECT ?,user_id,'ELIGIBLE' FROM users WHERE user_id=? AND role='VOTER' AND account_status='ACTIVE' ON DUPLICATE KEY UPDATE eligibility_status='ELIGIBLE'", [electionId, voterId]) } await conn.commit();
            res.json({ message: `Eligibility assigned/updated for ${ids.length} voter ID(s)`, voter_ids: ids })
        }
        catch (err) {
            await conn.rollback();
            throw err
        } finally { conn.release() }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not assign eligibility' })
    }
}
async function listEligibility(req, res) {
    try {
        const [rows] = await db.execute(`SELECT u.user_id,u.full_name,u.email,COALESCE(ee.eligibility_status,'NOT ASSIGNED') AS eligibility_status,EXISTS(SELECT 1 FROM votes v WHERE v.election_id=? AND v.voter_id=u.user_id) AS has_voted FROM users u LEFT JOIN election_eligibility ee ON ee.voter_id=u.user_id AND ee.election_id=? WHERE u.role='VOTER' ORDER BY u.full_name`, [Number(req.params.electionId), Number(req.params.electionId)]);
        res.json(rows)
    }
    catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not load eligibility list' })
    }
}
async function publishResults(req, res) {
    try {
        const id = Number(req.params.electionId);
        const [r] = await db.execute("UPDATE elections SET results_published=TRUE WHERE election_id=? AND election_status='COMPLETED'", [id]);
        if (!r.affectedRows) return res.status(400).json({ message: 'Set election status to COMPLETED before publishing results' });
        res.json({ message: 'Results published' })
    }
    catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Could not publish results' })
    }
}
module.exports = { listUsers, listElections, createElection, updateElectionStatus, listParties, createParty, createCandidate, assignEligibility, listEligibility, publishResults };
