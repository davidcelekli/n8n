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

		it('should return each raw page and stop when no data key is given', async () => {
			const firstPage = { contacts: contacts(100), meta: { total: '150' } };
			const secondPage = { contacts: contacts(50, 100), meta: { total: '150' } };
			const pages = [firstPage, secondPage];
			const offsets: unknown[] = [];

			requestWithAuthentication.mockImplementation(async (_credentialType, options) => {
				offsets.push(options.qs.offset);
				// Stop a loop that does not end, so that the test fails instead of hanging
				if (offsets.length > pages.length) throw new Error('Too many requests');
				return pages[offsets.length - 1];
			});

			const result = await activeCampaignApiRequestAllItems.call(
				executeFunctions,
				'GET',
				requestPath`/api/3/contacts`,
				{},
				{},
			);

			expect(offsets).toEqual([0, 100]);
			expect(result).toEqual([firstPage, secondPage]);
		});
	});
});
