import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { DollarSign, ShoppingCart, TrendingUp, Users, Activity, Package } from 'lucide-react';

interface CustomerSpendData {
  userId: string;
  email: string;
  companyName: string;
  customerName: string;
  totalSpend: number;
  orderCount: number;
  averageOrderValue: number;
  totalItems: number;
  lastOrderDate: string | null;
  daysSinceLastOrder: number | null;
  topProduct: string;
  productBreakdown: { [key: string]: number };
}

interface OrderData {
  id: string;
  user_id: string;
  total_amount: number;
  created_at: string;
  order_items: {
    id: string;
    product_name: string;
    product_id: string;
    total_price: number;
  }[];
  profiles: {
    id: string;
    company_name: string;
    customer_name: string;
    email: string;
  };
}

export default function CustomerSpendReports() {
  const [loading, setLoading] = useState(true);
  const [customerData, setCustomerData] = useState<CustomerSpendData[]>([]);
  const [filteredData, setFilteredData] = useState<CustomerSpendData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [minSpend, setMinSpend] = useState<number>(0);
  const [productFilter, setProductFilter] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState({
    totalRevenue: 0,
    averageSpend: 0,
    totalOrders: 0,
    totalCustomers: 0,
    activeCustomers: 0,
    averageOrderValue: 0,
  });

  useEffect(() => {
    fetchCustomerSpendData();
  }, []);

  useEffect(() => {
    filterData();
  }, [searchTerm, minSpend, productFilter, customerData]);

  const fetchCustomerSpendData = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select(`
          id,
          user_id,
          total_amount,
          created_at,
          order_items (
            id,
            product_name,
            product_id,
            total_price
          ),
          profiles (
            id,
            company_name,
            customer_name,
            email
          )
        `) as { data: OrderData[] | null; error: any };

      if (ordersError) throw ordersError;
      if (!ordersData) {
        setCustomerData([]);
        setFilteredData([]);
        return;
      }

      const customerMap = new Map<string, CustomerSpendData>();

      ordersData.forEach((order) => {
        const userId = order.user_id;
        if (!customerMap.has(userId)) {
          customerMap.set(userId, {
            userId,
            email: order.profiles?.email || 'N/A',
            companyName: order.profiles?.company_name || 'N/A',
            customerName: order.profiles?.customer_name || 'N/A',
            totalSpend: 0,
            orderCount: 0,
            averageOrderValue: 0,
            totalItems: 0,
            lastOrderDate: null,
            daysSinceLastOrder: null,
            topProduct: 'N/A',
            productBreakdown: {},
          });
        }

        const customer = customerMap.get(userId)!;
        customer.totalSpend += order.total_amount || 0;
        customer.orderCount += 1;
        customer.totalItems += order.order_items?.length || 0;

        if (!customer.lastOrderDate || new Date(order.created_at) > new Date(customer.lastOrderDate)) {
          customer.lastOrderDate = order.created_at;
        }

        order.order_items?.forEach((item) => {
          const productName = item.product_name || 'Unknown Product';
          customer.productBreakdown[productName] = (customer.productBreakdown[productName] || 0) + (item.total_price || 0);
        });
      });

      const processedData = Array.from(customerMap.values()).map((customer) => {
        customer.averageOrderValue = customer.orderCount > 0 ? customer.totalSpend / customer.orderCount : 0;

        if (customer.lastOrderDate) {
          const lastOrder = new Date(customer.lastOrderDate);
          const today = new Date();
          const diffTime = Math.abs(today.getTime() - lastOrder.getTime());
          customer.daysSinceLastOrder = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }

        const productEntries = Object.entries(customer.productBreakdown);
        if (productEntries.length > 0) {
          productEntries.sort((a, b) => b[1] - a[1]);
          customer.topProduct = productEntries[0][0];
        }

        return customer;
      });

      processedData.sort((a, b) => b.totalSpend - a.totalSpend);

      setCustomerData(processedData);
      setFilteredData(processedData);

      const totalRevenue = processedData.reduce((sum, c) => sum + c.totalSpend, 0);
      const totalOrders = processedData.reduce((sum, c) => sum + c.orderCount, 0);
      const activeCustomers = processedData.filter(c => c.daysSinceLastOrder !== null && c.daysSinceLastOrder <= 90).length;

      setStats({
        totalRevenue,
        averageSpend: processedData.length > 0 ? totalRevenue / processedData.length : 0,
        totalOrders,
        totalCustomers: processedData.length,
        activeCustomers,
        averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      });

    } catch (err: any) {
      console.error('Error fetching customer spend data:', err);
      setError(err.message || 'Failed to load customer spend data');
    } finally {
      setLoading(false);
    }
  };

  const filterData = () => {
    let filtered = customerData;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.companyName.toLowerCase().includes(term) ||
          c.customerName.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term)
      );
    }

    if (minSpend > 0) {
      filtered = filtered.filter((c) => c.totalSpend >= minSpend);
    }

    if (productFilter) {
      const term = productFilter.toLowerCase();
      filtered = filtered.filter((c) =>
        Object.keys(c.productBreakdown).some((product) => product.toLowerCase().includes(term))
      );
    }

    setFilteredData(filtered);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  if (loading) {
    return (
      <div className="bg-white shadow-lg rounded-lg p-12">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading customer spend data...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-600 px-6 py-4 rounded-lg">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Revenue</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.totalRevenue)}</p>
            </div>
            <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Average Spend per Customer</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.averageSpend)}</p>
            </div>
            <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
              <TrendingUp className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalOrders}</p>
            </div>
            <div className="h-12 w-12 bg-orange-100 rounded-full flex items-center justify-center">
              <ShoppingCart className="h-6 w-6 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Customers</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalCustomers}</p>
            </div>
            <div className="h-12 w-12 bg-purple-100 rounded-full flex items-center justify-center">
              <Users className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Active Customers (90d)</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats.activeCustomers}
                <span className="text-sm text-gray-500 ml-2">
                  ({stats.totalCustomers > 0 ? Math.round((stats.activeCustomers / stats.totalCustomers) * 100) : 0}%)
                </span>
              </p>
            </div>
            <div className="h-12 w-12 bg-teal-100 rounded-full flex items-center justify-center">
              <Activity className="h-6 w-6 text-teal-600" />
            </div>
          </div>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Average Order Value</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.averageOrderValue)}</p>
            </div>
            <div className="h-12 w-12 bg-pink-100 rounded-full flex items-center justify-center">
              <Package className="h-6 w-6 text-pink-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white shadow-lg rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="Search by company, name, or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="number"
              placeholder="Minimum spend (£)..."
              value={minSpend || ''}
              onChange={(e) => setMinSpend(Number(e.target.value))}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              placeholder="Filter by product..."
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {filteredData.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Found</h3>
            <p className="text-gray-600">No customers match your current filter criteria.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Spend
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Orders
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Avg Order Value
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Top Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Items Ordered
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Last Order
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredData.map((customer) => (
                  <tr key={customer.userId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{customer.companyName}</div>
                        <div className="text-sm text-gray-500">{customer.customerName}</div>
                        <div className="text-xs text-gray-400">{customer.email}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-green-600">{formatCurrency(customer.totalSpend)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{customer.orderCount}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatCurrency(customer.averageOrderValue)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900 max-w-xs truncate">{customer.topProduct}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{customer.totalItems}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(customer.lastOrderDate)}</div>
                      {customer.daysSinceLastOrder !== null && (
                        <div className="text-xs text-gray-500">
                          {customer.daysSinceLastOrder} days ago
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
