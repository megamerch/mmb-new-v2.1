import React from 'react';
import AdminUserFilesViewer from '../components/Admin/AdminUserFilesViewer';

const CustomerFiles: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-700 to-gray-600 shadow-xl rounded-lg overflow-hidden border-4 border-gray-500">
        <div className="px-8 py-4 text-center">
          <div className="inline-flex items-center justify-center space-x-3 bg-gray-800 px-6 py-3 rounded-lg border-2 border-gray-400">
            <h1 className="text-4xl font-black text-white uppercase tracking-wider">Customer Files</h1>
          </div>
          <p className="text-gray-100 mt-3 text-lg font-semibold">View and Manage Customer Uploads</p>
        </div>
      </div>

      <div className="bg-white shadow-lg rounded-lg p-6">
        <AdminUserFilesViewer />
      </div>
    </div>
  );
};

export default CustomerFiles;
