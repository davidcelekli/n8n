import type { IExecuteFunctions } from 'n8n-workflow';
import { requestPath } from 'n8n-workflow';
import type { Mocked } from 'vitest';

import { activeCampaignApiRequest, activeCampaignApiRequestAllItems } from '../GenericFunctions';

describe('ActiveCampaign GenericFunctions', () => {
	const requestWithAuthentication = vi.fn();

	const executeFunctions = {
		getCredentials: vi.fn(),
		getNode: vi.fn(),
		helpers: { requestWithAuthentication },
	} as unknown as Mocked<IExecuteFunctions>;

	beforeEach(() => {
		vi.clearAllMocks();
		requestWithAuthentication.mockResolvedValue({});
		executeFunctions.getCredentials.mockResolvedValue({
			apiUrl: 'https://n8n-test.api-us1.com',
		});
	});

	it('should encode path values as a single segment', async () => {
		const contactId = '101/notes?x=1';

		await activeCampaignApiRequest.call(
			executeFunctions,
			'GET',
			requestPath`/api/3/contacts/${contactId}`,
			{},
		);

		const [, options] = requestWithAuthentication.mock.calls[0];
		expect(String(options.uri)).toBe(
			'https://n8n-test.api-us1.com/api/3/contacts/101%2Fnotes%3Fx=1',
		);
	});

	describe('activeCampaignApiRequestAllItems', () => {
		const contacts = (count: number, start = 0) =>
			Array.from({ length: count }, (_, index) => ({ id: String(start + index + 1) }));

		const mockPages = (pages: object[]) => {
			const queries: object[] = [];
			requestWithAuthentication.mockImplementation(async (_credentialType, options) => {
				// The helper changes the query in place, so keep a copy of each one
				queries.push({ ...options.qs });
				if (queries.length > pages.length) throw new Error('Too many requests');
				return pages[queries.length - 1];
			});
			return queries;
		};

		it('should request pages with a moving offset until the total is reached', async () => {
			const queries = mockPages([
				{ contacts: contacts(100), meta: { total: '150' } },
				{ contacts: contacts(50, 100), meta: { total: '150' } },
			]);

			const result = await activeCampaignApiRequestAllItems.call(
				executeFunctions,
				'GET',
				requestPath`/api/3/contacts`,
				{},
				{ status: 1 },
				'contacts',
			);

			expect(queries).toEqual([
				{ status: 1, limit: 100, offset: 0 },
				{ status: 1, limit: 100, offset: 100 },
			]);
			expect(result).toEqual(contacts(150));
		});

		it('should make one request when the response has no total', async () => {
			const queries = mockPages([{ tags: contacts(3) }]);

			const result = await activeCampaignApiRequestAllItems.call(
				executeFunctions,
				'GET',
				requestPath`/api/3/tags`,
				{},
				{},
				'tags',
			);

			expect(queries).toHaveLength(1);
			expect(result).toEqual(contacts(3));
		});
	});
});
