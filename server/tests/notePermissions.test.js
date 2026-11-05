// Author-based permissions: members change only their own notes, admins any note
// in their own organisation, and other organisations still get 404.
const { request, app, pool, createOrg, addMember, auth, createNote, upgrade } = require('./helpers');

afterAll(() => pool.end());

describe('author-based note permissions', () => {
  let admin, alice, bob, bobNote, adminNote;

  beforeAll(async () => {
    admin = await createOrg('Perm');
    await upgrade(admin); // avoid the Free 3-note limit
    alice = await addMember(admin, 'alice');
    bob = await addMember(admin, 'bob');
    bobNote = await createNote(bob, 'Bob note', 'bob content');
    adminNote = await createNote(admin, 'Admin note', 'admin content');
  });

  const dbNote = async (id) => (await pool.query('SELECT * FROM notes WHERE id = ?', [id]))[0][0];

  test('list/get include the author name', async () => {
    const list = await request(app).get('/api/notes').set(auth(alice));
    const found = list.body.data.find((n) => n.id === bobNote.id);
    expect(found.author_name).toBe('bob');
    expect(found.created_by).toBe(bob.user.id);
    const one = await request(app).get(`/api/notes/${bobNote.id}`).set(auth(alice));
    expect(one.body.data.author_name).toBe('bob');
  });

  test("a member cannot edit another member's note (403, unchanged)", async () => {
    const res = await request(app).put(`/api/notes/${bobNote.id}`).set(auth(alice)).send({ title: 'HACK', content: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('You can only edit your own notes');
    expect((await dbNote(bobNote.id)).title).toBe('Bob note');
  });

  test("a member cannot pin another member's note (403)", async () => {
    const res = await request(app).patch(`/api/notes/${bobNote.id}/pin`).set(auth(alice));
    expect(res.status).toBe(403);
    expect((await dbNote(bobNote.id)).is_pinned).toBe(0);
  });

  test("a member cannot delete another member's note (403, still exists)", async () => {
    const res = await request(app).delete(`/api/notes/${bobNote.id}`).set(auth(alice));
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('You can only delete your own notes');
    expect(await dbNote(bobNote.id)).toBeDefined();
  });

  test("a member cannot change the admin's note", async () => {
    const res = await request(app).put(`/api/notes/${adminNote.id}`).set(auth(bob)).send({ title: 'HACK', content: 'x' });
    expect(res.status).toBe(403);
  });

  test('the author can edit, pin and delete their own note', async () => {
    const mine = await createNote(alice, 'Mine', 'c');
    const edit = await request(app).put(`/api/notes/${mine.id}`).set(auth(alice)).send({ title: 'Mine 2', content: 'c' });
    expect(edit.status).toBe(200);
    expect((await request(app).patch(`/api/notes/${mine.id}/pin`).set(auth(alice))).status).toBe(200);
    expect((await request(app).delete(`/api/notes/${mine.id}`).set(auth(alice))).status).toBe(200);
  });

  test("an org admin can edit, pin and delete any member's note in their org", async () => {
    const edit = await request(app).put(`/api/notes/${bobNote.id}`).set(auth(admin)).send({ title: 'Edited by admin', content: 'c' });
    expect(edit.status).toBe(200);
    expect(edit.body.data.author_name).toBe('bob'); // author is unchanged
    expect((await request(app).patch(`/api/notes/${bobNote.id}/pin`).set(auth(admin))).status).toBe(200);
    expect((await request(app).delete(`/api/notes/${bobNote.id}`).set(auth(admin))).status).toBe(200);
    expect(await dbNote(bobNote.id)).toBeUndefined();
  });

  test('other organisations still get 404 (not 403), even admins', async () => {
    const other = await createOrg('PermOther'); // admin of a different org
    const note = await createNote(alice, 'Alice private', 'c');
    for (const res of [
      await request(app).put(`/api/notes/${note.id}`).set(auth(other)).send({ title: 'x', content: 'x' }),
      await request(app).patch(`/api/notes/${note.id}/pin`).set(auth(other)),
      await request(app).delete(`/api/notes/${note.id}`).set(auth(other)),
    ]) {
      expect(res.status).toBe(404);
    }
    expect((await dbNote(note.id)).title).toBe('Alice private');
  });
});
