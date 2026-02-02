const request = require('supertest');
const app = require('../app');

describe('User endpoints', () => {
  it('should register a user', async () => {
    const res = await request(app)
      .post('/api/users/register')
      .send({ email: 'test@test.com', password: '123456', name: 'Test' });
    expect(res.statusCode).toEqual(201);
  });
});
